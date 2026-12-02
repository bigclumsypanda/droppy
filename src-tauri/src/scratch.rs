//! Emptied at start and every six hours; a file still open (a running script) stays until the next time.

use std::fs;
use std::path::{Path, PathBuf};
use std::time::{Duration, SystemTime};

use tauri::{AppHandle, Manager};

/// By the clock: a computer asleep meanwhile counts too.
const EMPTY_EVERY: Duration = Duration::from_secs(6 * 60 * 60);
const LOOK_EVERY: Duration = Duration::from_secs(5 * 60);

pub fn folder(app: &AppHandle) -> Result<PathBuf, String> {
    let folder = app
        .path()
        .app_cache_dir()
        .map_err(|error| format!("no cache folder: {error}"))?
        .join("scratch");

    fs::create_dir_all(&folder).map_err(|error| error.to_string())?;

    Ok(folder)
}

/// What cannot be removed now is left.
pub fn empty(folder: &Path) {
    let Ok(entries) = fs::read_dir(folder) else {
        return;
    };

    for entry in entries.flatten() {
        let path = entry.path();
        let _ = if path.is_dir() {
            fs::remove_dir_all(&path)
        } else {
            fs::remove_file(&path)
        };
    }
}

/// Off the start-up path: it may hold large downloads.
pub fn start(app: &AppHandle) {
    let Ok(folder) = folder(app) else {
        return;
    };

    std::thread::spawn(move || {
        empty(&folder);
        let mut emptied = SystemTime::now();

        loop {
            std::thread::sleep(LOOK_EVERY);

            if emptied.elapsed().is_ok_and(|since| since >= EMPTY_EVERY) {
                empty(&folder);
                let _ = fs::create_dir_all(&folder);
                emptied = SystemTime::now();
            }
        }
    });
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn emptying_removes_files_and_folders_and_keeps_the_folder() {
        let folder =
            std::env::temp_dir().join(format!("droppy-scratch-test-{}", std::process::id()));

        fs::create_dir_all(folder.join("job/deep")).expect("folders");
        fs::write(folder.join("note.txt"), "hi").expect("a file");
        fs::write(folder.join("job/deep/run.ps1"), "echo").expect("a nested file");

        empty(&folder);

        assert!(folder.is_dir());
        assert_eq!(fs::read_dir(&folder).expect("listed").count(), 0);

        let _ = fs::remove_dir_all(&folder);
    }
}
