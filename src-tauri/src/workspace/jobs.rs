//! Background commands (a dev server, a long build): each in its own shell, output kept as it comes (the latest part
//! when there is a lot), ended with its whole process tree. Every one still running ends when the app closes. A
//! foreground command the user interrupted joins them (`adopt`).

use std::collections::HashMap;
use std::path::Path;
use std::process::Stdio;
use std::sync::{Arc, Mutex};

use serde::Serialize;
use tauri::ipc::Channel;
use tokio::io::{AsyncRead, AsyncReadExt};
use tokio::process::Child;
use tokio::sync::mpsc;

use super::run::{hide_console, kill_tree, shell};

/// Older bytes make room for newer ones.
const KEEP_BYTES: usize = 256 * 1024;

/// Only that it ended.
#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct JobEnded {
    pub exit_code: Option<i32>,
    /// Ended by `stop` rather than by itself.
    pub stopped: bool,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct JobOutput {
    pub text: String,
    pub next: u64,
    /// Bytes between the asked offset and the oldest one still kept.
    pub skipped: u64,
    pub running: bool,
    pub exit_code: Option<i32>,
}

#[derive(Default)]
struct Kept {
    bytes: Vec<u8>,
    /// Offset of `bytes[0]` in the whole output.
    start: u64,
    ended: Option<JobEnded>,
}

impl Kept {
    fn push(&mut self, chunk: &[u8]) {
        self.bytes.extend_from_slice(chunk);

        if self.bytes.len() > KEEP_BYTES {
            let cut = self.bytes.len() - KEEP_BYTES;
            self.bytes.drain(..cut);
            self.start += cut as u64;
        }
    }

    fn read(&self, from: u64) -> JobOutput {
        let skipped = self.start.saturating_sub(from);
        let begin = from.saturating_sub(self.start).min(self.bytes.len() as u64) as usize;

        JobOutput {
            text: String::from_utf8_lossy(&self.bytes[begin..]).into_owned(),
            next: self.start + self.bytes.len() as u64,
            skipped,
            running: self.ended.is_none(),
            exit_code: self.ended.as_ref().and_then(|ended| ended.exit_code),
        }
    }
}

struct Job {
    pid: Option<u32>,
    kept: Arc<Mutex<Kept>>,
    stopped: Arc<std::sync::atomic::AtomicBool>,
}

/// By the id the webview gave them.
#[derive(Default)]
pub struct Jobs(Mutex<HashMap<String, Job>>);

impl Jobs {
    /// Returns at once; `ended` hears when it is over.
    pub fn start(
        &self,
        id: &str,
        cwd: &Path,
        command_line: &str,
        ended: Channel<JobEnded>,
    ) -> Result<(), String> {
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
        let kept = Arc::new(Mutex::new(Kept::default()));
        let readers: Vec<_> = [
            child
                .stdout
                .take()
                .map(|out| tokio::spawn(pump(out, kept.clone()))),
            child
                .stderr
                .take()
                .map(|err| tokio::spawn(pump(err, kept.clone()))),
        ]
        .into_iter()
        .flatten()
        .collect();

        self.watch(id, child, kept, readers, ended);

        Ok(())
    }

    /// `earlier` is what it wrote so far, `received` the rest as its readers pass it on.
    pub fn adopt(
        &self,
        id: &str,
        child: Child,
        mut received: mpsc::UnboundedReceiver<Vec<u8>>,
        earlier: &[u8],
        ended: Channel<JobEnded>,
    ) {
        let kept = Arc::new(Mutex::new(Kept::default()));

        if let Ok(mut kept) = kept.lock() {
            kept.push(earlier);
        }

        let sink = kept.clone();
        let reader = tokio::spawn(async move {
            while let Some(chunk) = received.recv().await {
                if let Ok(mut kept) = sink.lock() {
                    kept.push(&chunk);
                }
            }
        });

        self.watch(id, child, kept, vec![reader], ended);
    }

    /// `ended` is told once all it wrote is kept.
    fn watch(
        &self,
        id: &str,
        mut child: Child,
        kept: Arc<Mutex<Kept>>,
        readers: Vec<tokio::task::JoinHandle<()>>,
        ended: Channel<JobEnded>,
    ) {
        let stopped = Arc::new(std::sync::atomic::AtomicBool::new(false));

        if let Ok(mut jobs) = self.0.lock() {
            jobs.insert(
                id.to_string(),
                Job {
                    pid: child.id(),
                    kept: kept.clone(),
                    stopped: stopped.clone(),
                },
            );
        }

        tokio::spawn(async move {
            let code = child.wait().await.ok().and_then(|status| status.code());

            // What it wrote just before ending is part of its output.
            for reader in readers {
                let _ = reader.await;
            }

            let end = JobEnded {
                exit_code: code,
                stopped: stopped.load(std::sync::atomic::Ordering::Relaxed),
            };

            if let Ok(mut kept) = kept.lock() {
                kept.ended = Some(end.clone());
            }

            let _ = ended.send(end);
        });
    }

    pub fn read(&self, id: &str, from: u64) -> Result<JobOutput, String> {
        let jobs = self
            .0
            .lock()
            .map_err(|_| "the job list is poisoned".to_string())?;
        let job = jobs
            .get(id)
            .ok_or_else(|| format!("no background job '{id}'"))?;
        let kept = job
            .kept
            .lock()
            .map_err(|_| "the job output is poisoned".to_string())?;

        Ok(kept.read(from))
    }

    /// With everything it started; false when it was not running.
    pub fn stop(&self, id: &str) -> bool {
        let Ok(jobs) = self.0.lock() else {
            return false;
        };
        let Some(job) = jobs.get(id) else {
            return false;
        };
        let running = job
            .kept
            .lock()
            .map(|kept| kept.ended.is_none())
            .unwrap_or(false);

        if running {
            job.stopped
                .store(true, std::sync::atomic::Ordering::Relaxed);

            if let Some(pid) = job.pid {
                kill_tree(pid);
            }
        }

        running
    }

    pub fn stop_all(&self) {
        let ids: Vec<String> = self
            .0
            .lock()
            .map(|jobs| jobs.keys().cloned().collect())
            .unwrap_or_default();

        for id in ids {
            self.stop(&id);
        }
    }
}

async fn pump(mut from: impl AsyncRead + Unpin, kept: Arc<Mutex<Kept>>) {
    let mut buffer = vec![0_u8; 16 * 1024];

    while let Ok(read) = from.read(&mut buffer).await {
        if read == 0 {
            break;
        }

        if let Ok(mut kept) = kept.lock() {
            kept.push(&buffer[..read]);
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn keeps_the_latest_output_and_reads_from_an_offset() {
        let mut kept = Kept::default();
        kept.push(b"hello ");
        kept.push(b"world");

        let first = kept.read(0);
        assert_eq!(first.text, "hello world");
        assert_eq!(first.next, 11);
        assert!(first.running);

        kept.push(b"!");
        assert_eq!(kept.read(first.next).text, "!");

        kept.push(&vec![b'x'; KEEP_BYTES]);
        let late = kept.read(0);
        assert_eq!(late.skipped, 12);
        assert_eq!(late.text.len(), KEEP_BYTES);
    }
}
