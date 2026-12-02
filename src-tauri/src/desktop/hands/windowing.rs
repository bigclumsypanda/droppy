//! Moving and sizing do not bring a window forward. After each the window is read again, so the answer says where it
//! really is, not where it was asked to go.

use std::time::{Duration, Instant};

use super::super::reach::pick;
use super::super::screens::{self, Screen, Side};
use super::super::{Arrange, Bounds, WindowInfo};
use super::Hands;

/// Time for a window to answer a move, a size or a change of state before it is read again.
const ARRANGE_PAUSE: Duration = Duration::from_millis(250);
/// A window asked to close may ask something first.
const CLOSE_WAIT: Duration = Duration::from_millis(1500);

#[derive(Debug, Default)]
pub struct WindowAsk {
    pub action: String,
    pub window: Option<String>,
    pub x: Option<i32>,
    pub y: Option<i32>,
    pub width: Option<i32>,
    pub height: Option<i32>,
    /// From 1, for move, maximize, left and right.
    pub screen: Option<usize>,
}

impl Hands {
    pub fn listing(&mut self) -> Result<String, String> {
        let windows = self.platform.windows()?;
        let screens = self.platform.screens();
        let front = windows.first().map(|window| window.handle);
        let lines = windows
            .iter()
            .map(|window| {
                let state = self.state(window, &screens, front == Some(window.handle));

                format!("- \"{}\" ({}): {state}", window.title, window.app)
            })
            .collect::<Vec<_>>()
            .join("\n");

        Ok(format!(
            "Windows, the one in front first:\n{lines}\n{}\nPlaces and sizes are in the desktop's own units, as move and resize take them.",
            screens::describe(&screens)
        ))
    }

    /// The last look's window when `ask` names none.
    pub fn arrange(&mut self, ask: &WindowAsk) -> Result<(String, Option<WindowInfo>), String> {
        if ask.action == "list" {
            return Ok((self.listing()?, None));
        }

        let windows = self.platform.windows()?;
        let window = match ask.window.as_deref() {
            Some(which) => pick(&windows, Some(which))?,
            None => self
                .window
                .as_ref()
                .and_then(|known| windows.iter().find(|window| window.handle == known.handle))
                .cloned()
                .map_or_else(|| pick(&windows, None), Ok)?,
        };
        let screens = self.platform.screens();
        let how = self.how(ask, &window, &screens)?;

        // A window the agent arranges is the one its next actions go to.
        self.window = Some(window.clone());
        self.acted = true;

        for step in &how {
            match step {
                Arrange::Front => self.platform.focus(window.handle)?,
                other => self.platform.arrange(window.handle, *other)?,
            }

            std::thread::sleep(ARRANGE_PAUSE);
        }

        if how.last() == Some(&Arrange::Close) {
            return Ok(self.closed(&window));
        }

        let now = self
            .platform
            .windows()?
            .into_iter()
            .find(|other| other.handle == window.handle)
            .ok_or_else(|| format!("\"{}\" is gone", window.title))?;
        let front = self.platform.windows()?.first().map(|first| first.handle) == Some(now.handle);
        let state = self.state(&now, &screens, front);

        self.window = Some(now.clone());

        Ok((
            format!("{} \"{}\": now {state}", ask.action, now.title),
            Some(now),
        ))
    }

    fn how(
        &mut self,
        ask: &WindowAsk,
        window: &WindowInfo,
        screens: &[Screen],
    ) -> Result<Vec<Arrange>, String> {
        let own = screens::number_of(screens, &window.bounds)
            .and_then(|number| screens.get(number - 1).copied());
        let target = match ask.screen {
            Some(number) => Some(screens::numbered(screens, number)?),
            None => own,
        };
        // Onto another screen: the window goes there first, keeping its place within it.
        let onto = match (own, target) {
            (Some(from), Some(to)) if from != to => Some(Arrange::Place(screens::moved_onto(
                window.bounds,
                &from,
                &to,
            ))),
            _ => None,
        };
        let work = |side| {
            target
                .map(|screen| Arrange::Place(screens::half(screen.work, side)))
                .ok_or_else(|| "the screen of that window is unknown".to_string())
        };

        Ok(match ask.action.as_str() {
            "front" => vec![Arrange::Front],
            "minimize" => vec![Arrange::Minimize],
            "restore" => vec![Arrange::Restore],
            "close" => vec![Arrange::Close],
            "maximize" => onto.into_iter().chain([Arrange::Maximize]).collect(),
            "left" => vec![work(Side::Left)?],
            "right" => vec![work(Side::Right)?],
            "move" => match (ask.x, ask.y) {
                (Some(x), Some(y)) => vec![Arrange::Place(Bounds { x, y, ..window.bounds })],
                (None, None) => vec![onto.ok_or("move needs x and y, or a screen other than its own")?],
                _ => return Err("move needs both x and y".into()),
            },
            "resize" => {
                let width = ask.width.unwrap_or(window.bounds.width);
                let height = ask.height.unwrap_or(window.bounds.height);

                if ask.width.is_none() && ask.height.is_none() {
                    return Err("resize needs width, height or both".into());
                }

                vec![Arrange::Place(Bounds { width, height, ..window.bounds })]
            }
            other => {
                return Err(format!(
                    "unknown do \"{other}\"; use list, front, minimize, maximize, restore, close, move, resize, left or right"
                ))
            }
        })
    }

    /// `1200×800 at 100, 50 on screen 1, maximized, in front`.
    fn state(&mut self, window: &WindowInfo, screens: &[Screen], front: bool) -> String {
        if window.minimized {
            return "minimized".into();
        }

        let mut said = vec![screens::place(&window.bounds)];

        if let Some(number) =
            screens::number_of(screens, &window.bounds).filter(|_| screens.len() > 1)
        {
            said[0] = format!("{} on screen {number}", said[0]);
        }

        if self.platform.maximized(window.handle) == Some(true) {
            said.push("maximized".into());
        }

        if front {
            said.push("in front".into());
        }

        said.join(", ")
    }

    /// It may be asking something first (unsaved work), in front of it.
    fn closed(&mut self, window: &WindowInfo) -> (String, Option<WindowInfo>) {
        let started = Instant::now();

        while started.elapsed() < CLOSE_WAIT {
            let open = self
                .platform
                .windows()
                .map(|windows| windows.iter().any(|other| other.handle == window.handle))
                .unwrap_or(false);

            if !open {
                self.window = None;

                return (format!("closed \"{}\"", window.title), None);
            }

            std::thread::sleep(Duration::from_millis(150));
        }

        (
            format!(
                "asked \"{}\" to close, but it is still open: it may be asking something first (unsaved work); look at it",
                window.title
            ),
            Some(window.clone()),
        )
    }
}
