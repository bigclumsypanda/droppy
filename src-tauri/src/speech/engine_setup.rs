//! OmniVoice needs Python, PyTorch and its package, about 5 GB no installer can carry. `uv` makes them under
//! `engines_home`, its Python and cache kept there; only a checked environment is marked ready (`READY_MARK`), so a
//! setup that broke off is never started.

use std::collections::VecDeque;
use std::ffi::OsStr;
use std::io::{BufRead, BufReader};
use std::path::{Path, PathBuf};
use std::process::{Command, Stdio};
use std::sync::atomic::{AtomicBool, Ordering};

use serde::Serialize;

use super::engine_process::{engines_home, hide_console, python_of, Engine, Launch, READY_MARK};

/// As `pnpm voice:omni` makes it (`scripts/setup-omni-voice.mjs`): change both together.
const PYTHON_VERSION: &str = "3.12";
/// CUDA 12.8 runs on the driver the other GPU engines need.
#[cfg(not(target_os = "macos"))]
const TORCH_INDEX: Option<&str> = Some("https://download.pytorch.org/whl/cu128");
/// From PyPI, its Metal backend (MPS) built in.
#[cfg(target_os = "macos")]
const TORCH_INDEX: Option<&str> = None;
const TORCH: &[&str] = &["torch==2.11.0", "torchaudio==2.11.0"];
const PACKAGES: &[&str] = &["omnivoice==0.2.1", "soundfile==0.14.0"];
#[cfg(not(target_os = "macos"))]
const CHECK: &str =
    "import torch, omnivoice; assert torch.cuda.is_available(), 'PyTorch sees no GPU device'";
#[cfg(target_os = "macos")]
const CHECK: &str = "import torch, omnivoice; assert torch.backends.mps.is_available(), 'PyTorch sees no GPU device'";
const NO_CARD: &str = "the engine is installed, but PyTorch sees no GPU it can use";

const TAIL_LINES: usize = 6;

/// Two would write the same environment.
static SETTING_UP: AtomicBool = AtomicBool::new(false);

/// With the share of the whole way it begins at.
#[derive(Debug, Clone, Copy, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SetupStep {
    /// `python`, `torch`, `packages` or `check`.
    pub step: &'static str,
    pub share: f32,
}

pub fn can_set_up(engine: &Engine) -> bool {
    matches!(engine.launch, Launch::Python { .. }) && engines_home().is_some() && uv().is_some()
}

/// Blocks for minutes: run it off the UI's way.
pub fn set_up(engine: &Engine, report: impl Fn(SetupStep)) -> Result<(), String> {
    let Launch::Python { folder, .. } = engine.launch else {
        return Err(format!("{} cannot be set up from the app", engine.title));
    };
    let home = engines_home()
        .ok_or("the app has no data folder to set the engine up in")?
        .join(folder);
    let uv = uv().ok_or("uv, which sets the engine up, was not found")?;

    if SETTING_UP.swap(true, Ordering::SeqCst) {
        return Err(format!("{} is already being set up", engine.title));
    }

    let made = make(&home, &uv, &report);
    SETTING_UP.store(false, Ordering::SeqCst);
    made
}

fn make(home: &Path, uv: &Path, report: &impl Fn(SetupStep)) -> Result<(), String> {
    let mark = home.join(READY_MARK);
    let cache = home.join("cache");
    let python = python_of(home);
    let environment = home.join(".venv");

    std::fs::create_dir_all(home)
        .map_err(|error| format!("cannot make the engine's folder: {error}"))?;
    let _ = std::fs::remove_file(&mark);

    let tool = |args: &[&OsStr]| {
        let mut command = Command::new(uv);
        command
            .args(args)
            .env("UV_PYTHON_INSTALL_DIR", home.join("python"))
            .env("UV_CACHE_DIR", &cache)
            .env("UV_MANAGED_PYTHON", "1")
            .env("UV_NO_PROGRESS", "1");
        command
    };

    if !python.is_file() {
        report(SetupStep {
            step: "python",
            share: 0.0,
        });
        run(
            "making the Python environment",
            tool(&[
                OsStr::new("venv"),
                OsStr::new("--clear"),
                OsStr::new("--python"),
                OsStr::new(PYTHON_VERSION),
                environment.as_os_str(),
            ]),
        )?;
    }

    report(SetupStep {
        step: "torch",
        share: 0.05,
    });
    let mut torch: Vec<&OsStr> = vec![
        OsStr::new("pip"),
        OsStr::new("install"),
        OsStr::new("--python"),
    ];
    torch.push(python.as_os_str());
    torch.extend(TORCH.iter().map(OsStr::new));
    if let Some(index) = TORCH_INDEX {
        torch.extend([OsStr::new("--index-url"), OsStr::new(index)]);
    }
    run("installing PyTorch", tool(&torch))?;

    report(SetupStep {
        step: "packages",
        share: 0.85,
    });
    let mut packages: Vec<&OsStr> = vec![
        OsStr::new("pip"),
        OsStr::new("install"),
        OsStr::new("--python"),
    ];
    packages.push(python.as_os_str());
    packages.extend(PACKAGES.iter().map(OsStr::new));
    run("installing OmniVoice", tool(&packages))?;

    report(SetupStep {
        step: "check",
        share: 0.95,
    });
    let mut check = Command::new(&python);
    check.args(["-c", CHECK]);
    run("checking the engine", check).map_err(|error| {
        if error.contains("no GPU device") {
            NO_CARD.to_string()
        } else {
            error
        }
    })?;

    std::fs::write(&mark, "").map_err(|error| format!("cannot mark the engine ready: {error}"))?;
    // The environment's files are its own copies or links: the downloads are not needed again.
    let _ = std::fs::remove_dir_all(&cache);

    Ok(())
}

/// Keeps the last lines it wrote for its error.
fn run(what: &str, mut command: Command) -> Result<(), String> {
    command
        .stdin(Stdio::null())
        .stdout(Stdio::null())
        .stderr(Stdio::piped());
    hide_console(&mut command);

    let mut child = command
        .spawn()
        .map_err(|error| format!("{what} could not start: {error}"))?;
    let mut tail = VecDeque::with_capacity(TAIL_LINES);

    if let Some(stderr) = child.stderr.take() {
        for line in BufReader::new(stderr).lines().map_while(Result::ok) {
            let line = line.trim();

            if line.is_empty() {
                continue;
            }

            if tail.len() == TAIL_LINES {
                tail.pop_front();
            }

            tail.push_back(line.to_string());
        }
    }

    let status = child
        .wait()
        .map_err(|error| format!("{what} stopped: {error}"))?;

    if status.success() {
        Ok(())
    } else {
        Err(format!("{what} failed: {}", Vec::from(tail).join(" | ")))
    }
}

/// Shipped beside the app, or on the PATH.
fn uv() -> Option<PathBuf> {
    let file = format!("uv{}", std::env::consts::EXE_SUFFIX);
    let beside = std::env::current_exe()
        .ok()
        .and_then(|exe| exe.parent().map(|dir| dir.join(&file)));
    let on_path = std::env::var_os("PATH")
        .into_iter()
        .flat_map(|paths| std::env::split_paths(&paths).collect::<Vec<_>>())
        .map(|dir| dir.join(&file));

    beside
        .into_iter()
        .chain(on_path)
        .find(|path| path.is_file())
}
