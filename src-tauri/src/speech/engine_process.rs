//! Frames on stdout: one kind byte, a little-endian `u32` length, that many bytes. Out of process on purpose: the app
//! builds without CUDA, a GPU crash cannot take it down, and ending the process (or closing its stdin) gives all its
//! video memory back.

use std::ffi::OsString;
use std::io::{BufRead, BufReader, Read, Write};
use std::path::{Path, PathBuf};
use std::process::{Child, ChildStdin, Command, Stdio};
use std::sync::mpsc::{self, Receiver, RecvTimeoutError};
use std::sync::{Mutex, MutexGuard, OnceLock};
use std::time::Duration;

/// 1–7 s when measured.
const LOAD_TIMEOUT: Duration = Duration::from_secs(120);

pub const FRAME_READY: u8 = 0;
pub const FRAME_FAILED: u8 = 3;
/// JSON `{"share": 0..1, "step": "weights"}`; an engine may send none.
pub const FRAME_PROGRESS: u8 = 4;

pub type LoadReport<'a> = &'a dyn Fn(f32, &str);

/// A minute of audio.
const MAX_FRAME_BYTES: usize = 4 + 60 * 48_000 * 4;

/// Beside the models, out of their pruning; told once at start.
static ENGINES_HOME: OnceLock<PathBuf> = OnceLock::new();

/// Written once a Python environment set up by the app is whole and checked; a half-made one is not started.
pub const READY_MARK: &str = ".ready";

/// Only the first call counts.
pub fn set_engines_home(dir: PathBuf) {
    let _ = ENGINES_HOME.set(dir);
}

pub fn engines_home() -> Option<&'static Path> {
    ENGINES_HOME.get().map(PathBuf::as_path)
}

pub struct Engine {
    pub launch: Launch,
    /// Where the engine lives elsewhere: its program, or a Python engine's folder.
    pub path_variable: &'static str,
    pub title: &'static str,
    /// In a development checkout.
    pub setup: &'static str,
}

impl Engine {
    /// A command in a development checkout, the settings in an installed copy.
    pub fn missing(&self) -> String {
        if cfg!(debug_assertions) {
            format!("{} is not set up; run `{}` once", self.title, self.setup)
        } else {
            match self.launch {
                Launch::Python { .. } => format!(
                    "{} is not set up; set it up in Settings → Voice",
                    self.title
                ),
                Launch::Program(_) => {
                    format!("{} did not come with this copy of Droppy", self.title)
                }
            }
        }
    }
}

pub enum Launch {
    /// Built by `pnpm voice:build`; its name without the platform's extension.
    Program(&'static str),
    /// The `voice-engines/` folder holding the script and its `.venv`.
    Python {
        folder: &'static str,
        script: &'static str,
    },
}

pub struct EngineCommand {
    pub program: PathBuf,
    pub leading: Vec<PathBuf>,
}

/// One argument (a model's folder, or a spec) and variables of its own.
pub struct EngineStart {
    pub argument: OsString,
    pub environment: Vec<(String, String)>,
}

impl EngineStart {
    pub fn folder(model_dir: &Path) -> Self {
        Self {
            argument: model_dir.as_os_str().to_owned(),
            environment: Vec::new(),
        }
    }
}

pub struct EngineFrame {
    pub kind: u8,
    pub payload: Vec<u8>,
}

#[derive(serde::Deserialize)]
struct LoadStep {
    share: f32,
    step: String,
}

pub struct EngineProcess {
    title: &'static str,
    child: Mutex<Child>,
    stdin: Mutex<ChildStdin>,
    /// Whoever holds the lock is the one request being answered.
    frames: Mutex<Receiver<EngineFrame>>,
}

impl EngineProcess {
    /// From its variable, beside the app's program, or (development builds) where `pnpm voice:build` / `pnpm voice:omni`
    /// leave it. A Python engine's script and environment are looked for apart: an installed copy brings the script, the
    /// environment is set up in `engines_home`.
    pub fn command(engine: &Engine) -> Option<EngineCommand> {
        let named = std::env::var_os(engine.path_variable).map(PathBuf::from);
        let beside = std::env::current_exe()
            .ok()
            .and_then(|exe| exe.parent().map(Path::to_path_buf));
        let engines = Path::new(env!("CARGO_MANIFEST_DIR"))
            .parent()
            .map(|repository| repository.join("voice-engines"));

        match engine.launch {
            Launch::Program(name) => {
                let file = format!("{name}{}", std::env::consts::EXE_SUFFIX);
                let built = cfg!(debug_assertions).then(|| {
                    Path::new(env!("CARGO_MANIFEST_DIR"))
                        .join("target")
                        .join("voice-engines")
                        .join("release")
                        .join(&file)
                });

                // An installed copy lays a program with DLLs of its own in a folder of its name (the DirectML engine).
                let own_folder = beside.as_ref().map(|dir| dir.join(name).join(&file));

                [named, beside.map(|dir| dir.join(&file)), own_folder, built]
                    .into_iter()
                    .flatten()
                    .find(|path| path.is_file())
                    .map(|program| EngineCommand {
                        program,
                        leading: Vec::new(),
                    })
            }
            Launch::Python { folder, script } => {
                let source = cfg!(debug_assertions)
                    .then_some(engines)
                    .flatten()
                    .map(|dir| dir.join(folder));
                let shipped = beside.map(|dir| dir.join(folder));
                let set_up = engines_home()
                    .map(|home| home.join(folder))
                    .filter(|dir| dir.join(READY_MARK).is_file());
                let script = [named.clone(), shipped.clone(), source.clone()]
                    .into_iter()
                    .flatten()
                    .map(|dir| dir.join(script))
                    .find(|path| path.is_file())?;
                let program = [named, shipped, set_up, source]
                    .into_iter()
                    .flatten()
                    .map(|dir| python_of(&dir))
                    .find(|path| path.is_file())?;

                Some(EngineCommand {
                    program,
                    leading: vec![script],
                })
            }
        }
    }

    /// `report` hears how far loading came.
    pub fn start_with(
        engine: &Engine,
        start: &EngineStart,
        report: LoadReport<'_>,
    ) -> Result<Self, String> {
        let launch = Self::command(engine).ok_or_else(|| engine.missing())?;
        let mut command = Command::new(&launch.program);
        command
            .args(&launch.leading)
            .arg(&start.argument)
            .envs(start.environment.iter().map(|(key, value)| (key, value)))
            .stdin(Stdio::piped())
            .stdout(Stdio::piped())
            .stderr(Stdio::piped());
        hide_console(&mut command);

        let mut child = command
            .spawn()
            .map_err(|error| format!("cannot start {}: {error}", engine.title))?;
        let stdin = child.stdin.take().ok_or("the engine has no input")?;
        let stdout = child.stdout.take().ok_or("the engine has no output")?;
        let (sender, frames) = mpsc::channel();

        std::thread::spawn(move || {
            let mut stdout = stdout;

            while let Some(frame) = read_frame(&mut stdout) {
                if sender.send(frame).is_err() {
                    break;
                }
            }
        });

        if let Some(stderr) = child.stderr.take() {
            std::thread::spawn(move || {
                for line in BufReader::new(stderr).lines().map_while(Result::ok) {
                    eprintln!("[droppy] {line}");
                }
            });
        }

        let process = Self {
            title: engine.title,
            child: Mutex::new(child),
            stdin: Mutex::new(stdin),
            frames: Mutex::new(frames),
        };
        let loaded = {
            let frames = process.turn()?;
            let mut frame = process.receive(&frames, LOAD_TIMEOUT)?;

            while frame.kind == FRAME_PROGRESS {
                if let Ok(step) = serde_json::from_slice::<LoadStep>(&frame.payload) {
                    report(step.share.clamp(0.0, 1.0), &step.step);
                }

                frame = process.receive(&frames, LOAD_TIMEOUT)?;
            }

            frame
        };

        match loaded.kind {
            FRAME_READY => Ok(process),
            FRAME_FAILED => Err(format!(
                "the model did not load: {}",
                String::from_utf8_lossy(&loaded.payload)
            )),
            _ => Err(format!("{} answered out of turn", engine.title)),
        }
    }

    /// The next request waits until the guard is dropped.
    pub fn turn(&self) -> Result<MutexGuard<'_, Receiver<EngineFrame>>, String> {
        self.frames.lock().map_err(|_| self.stopped())
    }

    pub fn receive(
        &self,
        frames: &Receiver<EngineFrame>,
        patience: Duration,
    ) -> Result<EngineFrame, String> {
        frames.recv_timeout(patience).map_err(|error| match error {
            RecvTimeoutError::Timeout => format!("{} did not answer in time", self.title),
            RecvTimeoutError::Disconnected => self.stopped(),
        })
    }

    pub fn send(&self, bytes: &[u8]) -> Result<(), String> {
        let mut stdin = self.stdin.lock().map_err(|_| self.stopped())?;

        stdin
            .write_all(bytes)
            .and_then(|()| stdin.flush())
            .map_err(|_| self.stopped())
    }

    pub fn alive(&self) -> bool {
        self.child
            .lock()
            .is_ok_and(|mut child| matches!(child.try_wait(), Ok(None)))
    }

    /// The next use starts it anew.
    pub fn kill(&self) {
        if let Ok(mut child) = self.child.lock() {
            let _ = child.kill();
            let _ = child.wait();
        }
    }

    fn stopped(&self) -> String {
        format!("{} stopped", self.title)
    }
}

impl Drop for EngineProcess {
    fn drop(&mut self) {
        self.kill();
    }
}

pub fn python_of(folder: &Path) -> PathBuf {
    if cfg!(windows) {
        folder.join(".venv").join("Scripts").join("python.exe")
    } else {
        folder.join(".venv").join("bin").join("python")
    }
}

/// `None` once the engine is gone.
fn read_frame(from: &mut impl Read) -> Option<EngineFrame> {
    let mut head = [0_u8; 5];
    from.read_exact(&mut head).ok()?;
    let length = u32::from_le_bytes([head[1], head[2], head[3], head[4]]) as usize;

    if length > MAX_FRAME_BYTES {
        return None;
    }

    let mut payload = vec![0_u8; length];
    from.read_exact(&mut payload).ok()?;

    Some(EngineFrame {
        kind: head[0],
        payload,
    })
}

/// A console program started by a windowed one would flash a console window.
#[cfg(windows)]
pub fn hide_console(command: &mut Command) {
    use std::os::windows::process::CommandExt;

    const CREATE_NO_WINDOW: u32 = 0x0800_0000;
    command.creation_flags(CREATE_NO_WINDOW);
}

#[cfg(not(windows))]
pub fn hide_console(_command: &mut Command) {}

#[cfg(test)]
mod tests {
    use super::*;

    fn bytes(kind: u8, payload: &[u8]) -> Vec<u8> {
        let mut frame = vec![kind];
        frame.extend_from_slice(&(payload.len() as u32).to_le_bytes());
        frame.extend_from_slice(payload);

        frame
    }

    #[test]
    fn frames_are_read_one_after_another_until_the_engine_is_gone() {
        let mut stream = bytes(FRAME_READY, &[]);
        stream.extend(bytes(1, &[1, 2, 3, 4, 5, 6, 7, 8]));
        stream.extend(bytes(FRAME_FAILED, "no CUDA device".as_bytes()));
        let mut reader = stream.as_slice();

        assert!(read_frame(&mut reader).is_some_and(|frame| frame.kind == FRAME_READY));
        assert!(read_frame(&mut reader).is_some_and(|frame| frame.payload.len() == 8));
        assert!(read_frame(&mut reader)
            .is_some_and(|frame| frame.kind == FRAME_FAILED && frame.payload == b"no CUDA device"));
        assert!(read_frame(&mut reader).is_none());
    }

    #[test]
    fn a_frame_of_an_absurd_length_ends_the_reading() {
        let mut absurd = vec![1_u8];
        absurd.extend_from_slice(&u32::MAX.to_le_bytes());

        assert!(read_frame(&mut absurd.as_slice()).is_none());
    }
}
