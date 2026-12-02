//! A program that was already running and only brought its window forward counts as opened.

use std::time::{Duration, Instant};

use super::super::programs::{self, Opening, Target};
use super::super::WindowInfo;
use super::Hands;

/// Read again after this long: a program may have been installed meanwhile.
const PROGRAMS_FRESH: Duration = Duration::from_secs(120);
/// A slower one is said to be still starting.
const WINDOW_WAIT: Duration = Duration::from_secs(15);
const POLL: Duration = Duration::from_millis(250);
/// Time to finish appearing (its title, its place) before it is read.
const SETTLE: Duration = Duration::from_millis(400);
/// A program already running whose window is in front (one that keeps a single window) opens nothing new: after this
/// long without a new window, that window is its.
const ALREADY_IN_FRONT: Duration = Duration::from_millis(1500);

pub struct Opened {
    pub done: String,
    pub window: Option<WindowInfo>,
}

impl Hands {
    pub fn open_app(
        &mut self,
        name: Option<&str>,
        path: Option<&str>,
        args: Option<&str>,
        cwd: Option<&str>,
    ) -> Result<Opened, String> {
        let target = match (
            path.map(str::trim).filter(|path| !path.is_empty()),
            name.map(str::trim).filter(|name| !name.is_empty()),
        ) {
            (Some(path), _) => Target::Path(path.to_string()),
            (None, Some(name)) if programs::is_path(name) => Target::Path(name.to_string()),
            (None, Some(name)) => Target::Program(self.program(name)?),
            (None, None) => {
                return Err("give name (the program as the system shows it) or path".into())
            }
        };
        let opening = Opening {
            target,
            args: args
                .map(str::to_string)
                .filter(|args| !args.trim().is_empty()),
            cwd: cwd.map(str::to_string).filter(|cwd| !cwd.trim().is_empty()),
        };
        let before = self.platform.windows()?;
        let process = self.platform.open(&opening)?;
        let window = self.window_of(&opening, &before, process);

        let Some(window) = window else {
            return Ok(Opened {
                done: format!(
                    "started {}, but no window of it came in {} s: it may still be starting (screen_wait with its name as window), or it has none",
                    opening.named(),
                    WINDOW_WAIT.as_secs()
                ),
                window: None,
            });
        };

        // A program started from the background may open behind the window in front.
        let _ = self.platform.focus(window.handle);
        self.window = Some(window.clone());
        self.acted = true;

        Ok(Opened {
            done: format!(
                "started {}: its window \"{}\" ({}) is in front",
                opening.named(),
                window.title,
                window.app
            ),
            window: Some(window),
        })
    }

    fn program(&mut self, name: &str) -> Result<programs::Program, String> {
        let fresh = self
            .programs
            .as_ref()
            .filter(|(read, _)| read.elapsed() < PROGRAMS_FRESH);

        if let Some(Ok(program)) = fresh.map(|(_, known)| programs::choose(known, name)) {
            return Ok(program);
        }

        let listed = self.platform.programs()?;
        let chosen = programs::choose(&listed, name);

        self.programs = Some((Instant::now(), listed));

        chosen
    }

    /// A new window of its process, else a new one carrying its name, else any new one in front; for a program already
    /// running, its window that came in front.
    fn window_of(
        &mut self,
        opening: &Opening,
        before: &[WindowInfo],
        process: Option<u32>,
    ) -> Option<WindowInfo> {
        let started = Instant::now();
        let known: Vec<i64> = before.iter().map(|window| window.handle).collect();
        let front_before = before.first().map(|window| window.handle);
        let words = opening.words();
        let named = |window: &WindowInfo| {
            let said = format!("{} {}", window.title, window.app).to_lowercase();

            words.iter().any(|word| said.contains(word.as_str()))
        };

        while started.elapsed() < WINDOW_WAIT {
            std::thread::sleep(POLL);

            let Ok(windows) = self.platform.windows() else {
                continue;
            };
            let new: Vec<&WindowInfo> = windows
                .iter()
                .filter(|window| !known.contains(&window.handle) && !window.minimized)
                .collect();
            let ours = new
                .iter()
                .find(|window| {
                    process.is_some() && self.platform.process_of(window.handle) == process
                })
                .or_else(|| new.iter().find(|window| named(window)))
                .or_else(|| new.first());

            if let Some(window) = ours {
                let handle = window.handle;
                std::thread::sleep(SETTLE);

                return self
                    .platform
                    .windows()
                    .ok()?
                    .into_iter()
                    .find(|window| window.handle == handle);
            }

            let front = windows.first().filter(|front| {
                named(front)
                    && (Some(front.handle) != front_before || started.elapsed() >= ALREADY_IN_FRONT)
            });

            if let Some(front) = front {
                return Some(front.clone());
            }
        }

        // Nothing new came and none of it is in front: a window of it already open behind others, which the caller brings
        // forward.
        self.platform
            .windows()
            .ok()?
            .into_iter()
            .find(|window| named(window) && known.contains(&window.handle))
    }
}
