//! Applications in the folders the Finder's Applications lists, started (or a path opened) by `open`.

use std::path::{Path, PathBuf};
use std::process::Command;

use crate::desktop::programs::{Opening, Program, Target};

/// The user's own last.
const FOLDERS: [&str; 5] = [
    "/Applications",
    "/Applications/Utilities",
    "/System/Applications",
    "/System/Applications/Utilities",
    "~/Applications",
];

pub fn programs() -> Result<Vec<Program>, String> {
    let home = std::env::var_os("HOME").map(PathBuf::from);
    let mut found = Vec::new();

    for folder in FOLDERS {
        let folder = match (folder.strip_prefix("~/"), &home) {
            (Some(rest), Some(home)) => home.join(rest),
            (Some(_), None) => continue,
            (None, _) => PathBuf::from(folder),
        };

        let Ok(entries) = std::fs::read_dir(&folder) else {
            continue;
        };

        for entry in entries.flatten() {
            let path = entry.path();

            if let Some(name) = bundle_name(&path) {
                found.push(Program {
                    name,
                    id: path.to_string_lossy().into_owned(),
                });
            }
        }
    }

    Ok(found)
}

/// `open` does not tell the process it started.
pub fn open(what: &Opening) -> Result<Option<u32>, String> {
    let mut command = Command::new("/usr/bin/open");

    match &what.target {
        Target::Program(program) => command.arg("-a").arg(&program.id),
        Target::Path(path) => command.arg(path),
    };

    if let Some(args) = &what.args {
        command.arg("--args").args(args.split_whitespace());
    }

    if let Some(cwd) = &what.cwd {
        command.current_dir(cwd);
    }

    let output = command
        .output()
        .map_err(|error| format!("macOS could not start {}: {error}", what.named()))?;

    if !output.status.success() {
        return Err(format!(
            "macOS could not start {}: {}",
            what.named(),
            String::from_utf8_lossy(&output.stderr).trim()
        ));
    }

    Ok(None)
}

fn bundle_name(path: &Path) -> Option<String> {
    let name = path.file_name()?.to_str()?.strip_suffix(".app")?;

    (!name.is_empty()).then(|| name.to_string())
}
