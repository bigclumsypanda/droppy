//! PowerShell on Windows, `sh` elsewhere. Output keeps its head and tail; a run that outlives its timeout or is
//! cancelled ends with its whole process tree, and no console window flashes. A run the user interrupted goes on as
//! a background job (`Jobs::adopt`).

use std::collections::HashMap;
use std::path::Path;
use std::process::Stdio;
use std::sync::Mutex;
use std::time::Duration;

use serde::Serialize;
use tauri::ipc::Channel;
use tokio::io::{AsyncRead, AsyncReadExt};
use tokio::process::Command;
use tokio::sync::{mpsc, oneshot};

use super::jobs::{JobEnded, Jobs};

/// Its start and, mostly, its end.
const HEAD_BYTES: usize = 8 * 1024;
const TAIL_BYTES: usize = 40 * 1024;

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct RunResult {
    pub exit_code: Option<i32>,
    pub output: String,
    pub timed_out: bool,
    pub cancelled: bool,
    /// Left out of the middle.
    pub omitted_bytes: u64,
    /// The background job it goes on as, when handed over instead of waited for.
    pub detached: Option<String>,
}

enum Stop {
    /// With its whole process tree.
    Cancel,
    /// `ended` hears when it is over.
    Detach {
        job: String,
        ended: Channel<JobEnded>,
    },
}

/// By the id the webview gave them, so a cancel can end one.
#[derive(Default)]
pub struct Runs(Mutex<HashMap<String, oneshot::Sender<Stop>>>);

impl Runs {
    pub fn cancel(&self, id: &str) -> bool {
        self.tell(id, Stop::Cancel)
    }

    /// False when it already ended.
    pub fn detach(&self, id: &str, job: &str, ended: Channel<JobEnded>) -> bool {
        self.tell(
            id,
            Stop::Detach {
                job: job.to_string(),
                ended,
            },
        )
    }

    fn tell(&self, id: &str, stop: Stop) -> bool {
        self.0
            .lock()
            .ok()
            .and_then(|mut runs| runs.remove(id))
            .is_some_and(|sender| sender.send(stop).is_ok())
    }
}

#[derive(Default)]
struct Kept {
    head: Vec<u8>,
    tail: Vec<u8>,
    omitted: u64,
}

impl Kept {
    fn push(&mut self, mut bytes: &[u8]) {
        if self.head.len() < HEAD_BYTES {
            let room = (HEAD_BYTES - self.head.len()).min(bytes.len());
            self.head.extend_from_slice(&bytes[..room]);
            bytes = &bytes[room..];
        }

        self.tail.extend_from_slice(bytes);

        if self.tail.len() > TAIL_BYTES * 2 {
            let cut = self.tail.len() - TAIL_BYTES;
            self.omitted += cut as u64;
            self.tail.drain(..cut);
        }
    }

    fn finish(mut self) -> (String, u64) {
        if self.tail.len() > TAIL_BYTES {
            let cut = self.tail.len() - TAIL_BYTES;
            self.omitted += cut as u64;
            self.tail.drain(..cut);
        }

        let head = String::from_utf8_lossy(&self.head);
        let tail = String::from_utf8_lossy(&self.tail);

        if self.omitted == 0 {
            (format!("{head}{tail}"), 0)
        } else {
            (
                format!("{head}\n… {} bytes left out …\n{tail}", self.omitted),
                self.omitted,
            )
        }
    }
}

pub(super) fn shell(command_line: &str) -> Command {
    if cfg!(windows) {
        let mut command = Command::new("powershell.exe");
        // UTF-8 out, so Cyrillic and accents survive; the user's profile is not loaded.
        let script = format!("[Console]::OutputEncoding = [System.Text.Encoding]::UTF8; $OutputEncoding = [System.Text.Encoding]::UTF8; {command_line}");
        command.args([
            "-NoProfile",
            "-NonInteractive",
            "-ExecutionPolicy",
            "Bypass",
            "-Command",
            &script,
        ]);
        command
    } else {
        let mut command = Command::new("sh");
        command.args(["-c", command_line]);
        command
    }
}

pub fn hide_console(command: &mut Command) {
    #[cfg(windows)]
    {
        const CREATE_NO_WINDOW: u32 = 0x0800_0000;
        command.creation_flags(CREATE_NO_WINDOW);
    }

    #[cfg(unix)]
    {
        // Its own process group, so the whole tree can be ended at once.
        command.process_group(0);
    }
}

pub fn kill_tree(pid: u32) {
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;

        const CREATE_NO_WINDOW: u32 = 0x0800_0000;
        let _ = std::process::Command::new("taskkill")
            .args(["/T", "/F", "/PID", &pid.to_string()])
            .creation_flags(CREATE_NO_WINDOW)
            .stdout(Stdio::null())
            .stderr(Stdio::null())
            .status();
    }

    #[cfg(unix)]
    {
        // SAFETY: kill(2) with a negative pid signals the process group the child leads; it touches no memory.
        unsafe {
            libc::kill(-(pid as i32), libc::SIGKILL);
        }
    }
}

async fn pump(mut from: impl AsyncRead + Unpin, to: mpsc::UnboundedSender<Vec<u8>>) {
    let mut buffer = vec![0_u8; 16 * 1024];

    while let Ok(read) = from.read(&mut buffer).await {
        if read == 0 || to.send(buffer[..read].to_vec()).is_err() {
            break;
        }
    }
}

pub async fn run(
    runs: &Runs,
    jobs: &Jobs,
    id: &str,
    cwd: &Path,
    command_line: &str,
    timeout: Duration,
) -> Result<RunResult, String> {
    if !cwd.is_dir() {
        return Err(format!("'{}' is not a folder", cwd.display()));
    }

    let mut command = shell(command_line);
    command
        .current_dir(cwd)
        .stdin(Stdio::null())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .kill_on_drop(true);
    hide_console(&mut command);

    let mut child = command
        .spawn()
        .map_err(|error| format!("cannot start the shell: {error}"))?;
    let pid = child.id();
    let (sender, mut received) = mpsc::unbounded_channel();

    if let Some(stdout) = child.stdout.take() {
        tokio::spawn(pump(stdout, sender.clone()));
    }

    if let Some(stderr) = child.stderr.take() {
        tokio::spawn(pump(stderr, sender.clone()));
    }

    drop(sender);

    let (stop, mut stopped) = oneshot::channel();

    if let Ok(mut map) = runs.0.lock() {
        map.insert(id.to_string(), stop);
    }

    let mut kept = Kept::default();
    let deadline = tokio::time::sleep(timeout);
    tokio::pin!(deadline);
    let mut ended = None;
    let mut timed_out = false;
    let mut cancelled = false;
    let mut detach = None;
    let mut open = true;

    loop {
        tokio::select! {
            chunk = received.recv(), if open => match chunk {
                Some(bytes) => kept.push(&bytes),
                None => open = false,
            },
            status = child.wait(), if ended.is_none() => {
                ended = Some(status.ok().and_then(|status| status.code()));

                if !open {
                    break;
                }
            },
            () = &mut deadline => {
                timed_out = true;
                break;
            },
            stop = &mut stopped => {
                match stop {
                    Ok(Stop::Detach { job, ended }) => detach = Some((job, ended)),
                    _ => cancelled = true,
                }

                break;
            },
        }

        if ended.is_some() && !open {
            break;
        }
    }

    if let Ok(mut map) = runs.0.lock() {
        map.remove(id);
    }

    // Handed over: the job starts with what it wrote so far and keeps reading the rest.
    if let Some((job, ended)) = detach {
        let (output, omitted_bytes) = kept.finish();

        jobs.adopt(&job, child, received, output.as_bytes(), ended);

        return Ok(RunResult {
            exit_code: None,
            output,
            timed_out: false,
            cancelled: false,
            omitted_bytes,
            detached: Some(job),
        });
    }

    if timed_out || cancelled {
        if let Some(pid) = pid {
            kill_tree(pid);
        }

        let _ = child.wait().await;
        // What came before the end is still worth reading.
        while let Ok(bytes) = received.try_recv() {
            kept.push(&bytes);
        }
    }

    let (output, omitted_bytes) = kept.finish();

    Ok(RunResult {
        exit_code: ended.flatten(),
        output,
        timed_out,
        cancelled,
        omitted_bytes,
        detached: None,
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn keeps_head_and_tail_of_a_long_output() {
        let mut kept = Kept::default();
        kept.push(&vec![b'a'; HEAD_BYTES]);
        kept.push(&vec![b'b'; TAIL_BYTES * 3]);
        let (output, omitted) = kept.finish();

        assert_eq!(omitted, (TAIL_BYTES * 2) as u64);
        assert!(output.starts_with('a'));
        assert!(output.ends_with('b'));
    }

    #[tokio::test]
    async fn runs_and_times_out() {
        let runs = Runs::default();
        let dir = std::env::temp_dir();
        let done = run(
            &runs,
            &Jobs::default(),
            "a",
            &dir,
            "echo hello",
            Duration::from_secs(30),
        )
        .await
        .unwrap();
        assert_eq!(done.exit_code, Some(0));
        assert!(done.output.contains("hello"));

        let slow = if cfg!(windows) {
            "Start-Sleep -Seconds 20"
        } else {
            "sleep 20"
        };
        let stuck = run(
            &runs,
            &Jobs::default(),
            "b",
            &dir,
            slow,
            Duration::from_millis(1500),
        )
        .await
        .unwrap();
        assert!(stuck.timed_out);
    }

    #[tokio::test]
    async fn hands_a_run_over_to_the_background() {
        let runs = std::sync::Arc::new(Runs::default());
        let jobs = std::sync::Arc::new(Jobs::default());
        let dir = std::env::temp_dir();
        let slow = if cfg!(windows) {
            "Write-Output started; Start-Sleep -Seconds 2; Write-Output finished"
        } else {
            "echo started; sleep 2; echo finished"
        };
        let running = {
            let (runs, jobs) = (runs.clone(), jobs.clone());

            tokio::spawn(async move {
                run(&runs, &jobs, "c", &dir, slow, Duration::from_secs(30)).await
            })
        };

        tokio::time::sleep(Duration::from_millis(500)).await;
        assert!(runs.detach("c", "job-c", Channel::new(|_| Ok(()))));

        let handed = running.await.unwrap().unwrap();
        assert_eq!(handed.detached.as_deref(), Some("job-c"));
        assert!(!handed.cancelled);

        let mut output = jobs.read("job-c", 0).unwrap();

        for _ in 0..100 {
            if !output.running {
                break;
            }

            tokio::time::sleep(Duration::from_millis(100)).await;
            output = jobs.read("job-c", 0).unwrap();
        }

        assert!(!output.running);
        assert!(output.text.contains("finished"), "{}", output.text);
        assert!(!runs.detach("c", "job-d", Channel::new(|_| Ok(()))));
    }
}
