//! launchd gives an app started from the Finder, the Dock or at login a bare `PATH` (`/usr/bin:/bin:/usr/sbin:/sbin`).
//! The login shell is asked once and read between two markers (an interactive shell may print a greeting). Started
//! from a terminal (`TERM` set), Droppy already has it.

use std::io::Read;
use std::process::{Command, Stdio};
use std::time::{Duration, Instant};

use super::SearchPath;

/// A shell that has not answered in this long (a slow profile, one waiting for input) is left, and the bare path kept.
const WAIT: Duration = Duration::from_secs(3);
const MARK: &str = "__DROPPY_PATH__";

pub struct LoginShell;

impl SearchPath for LoginShell {
    fn user_path(&self) -> Option<String> {
        if std::env::var_os("TERM").is_some() {
            return None;
        }

        let shell = std::env::var("SHELL")
            .ok()
            .filter(|shell| !shell.is_empty())
            .unwrap_or_else(|| "/bin/zsh".into());
        let mut child = Command::new(shell)
            .args(["-ilc", &format!("printf '{MARK}%s{MARK}' \"$PATH\"")])
            .stdin(Stdio::null())
            .stdout(Stdio::piped())
            .stderr(Stdio::null())
            .spawn()
            .ok()?;
        let started = Instant::now();

        loop {
            match child.try_wait() {
                Ok(Some(_)) => break,
                Ok(None) if started.elapsed() < WAIT => {
                    std::thread::sleep(Duration::from_millis(20))
                }
                _ => {
                    let _ = child.kill();
                    let _ = child.wait();

                    return None;
                }
            }
        }

        let mut said = String::new();
        child.stdout.take()?.read_to_string(&mut said).ok()?;

        between_marks(&said)
    }
}

fn between_marks(said: &str) -> Option<String> {
    let (_, rest) = said.split_once(MARK)?;
    let (path, _) = rest.split_once(MARK)?;

    (!path.trim().is_empty()).then(|| path.trim().to_string())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_greeting_around_the_path_is_left_out() {
        let said = format!("Welcome!\n{MARK}/opt/homebrew/bin:/usr/bin{MARK}");

        assert_eq!(
            between_marks(&said).as_deref(),
            Some("/opt/homebrew/bin:/usr/bin")
        );
        assert_eq!(between_marks("no marks"), None);
        assert_eq!(between_marks(&format!("{MARK}{MARK}")), None);
    }
}
