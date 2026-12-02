//! One key tapped a few times quickly with nothing else pressed between: held keys, shortcuts and typing never knock.

use std::time::{Duration, Instant};

use serde::Deserialize;

use crate::system::keys::KeyEvent;

/// `ctrl`, `shift` or `alt` for either of the two, or any key by its web name (`ControlRight`, `CapsLock`, `KeyQ`).
#[derive(Clone, Debug, PartialEq, Eq, Deserialize)]
#[serde(transparent)]
pub struct KnockKey(String);

impl KnockKey {
    fn matches(&self, code: Option<&str>) -> bool {
        let Some(code) = code else {
            return false;
        };

        match self.0.as_str() {
            "ctrl" => code.starts_with("Control"),
            "shift" => code.starts_with("Shift"),
            "alt" => code.starts_with("Alt"),
            wanted => code == wanted,
        }
    }
}

/// From one release to the next press.
const GAP: Duration = Duration::from_millis(450);
/// Held longer than this: held, not tapped.
const TAP: Duration = Duration::from_millis(300);

pub struct Knock {
    key: KnockKey,
    times: u32,
    taps: u32,
    down_at: Option<Instant>,
    last_up: Option<Instant>,
}

impl Knock {
    pub fn new(key: KnockKey, times: u32) -> Self {
        Self {
            key,
            times: times.max(2),
            taps: 0,
            down_at: None,
            last_up: None,
        }
    }

    /// True on the knock's last tap.
    pub fn hear(&mut self, event: KeyEvent, now: Instant) -> bool {
        if !self.key.matches(event.code) {
            // Another key in between: typing or a shortcut, not a knock.
            if event.down {
                self.reset();
            }

            return false;
        }

        if event.down {
            // A held key repeats its press: only the first counts.
            self.down_at.get_or_insert(now);

            return false;
        }

        let Some(down_at) = self.down_at.take() else {
            return false;
        };

        if now.duration_since(down_at) > TAP {
            self.reset();

            return false;
        }

        let close = self.last_up.is_some_and(|up| now.duration_since(up) <= GAP);

        self.taps = if close { self.taps + 1 } else { 1 };
        self.last_up = Some(now);

        if self.taps < self.times {
            return false;
        }

        self.reset();

        true
    }

    fn reset(&mut self) {
        self.taps = 0;
        self.down_at = None;
        self.last_up = None;
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn key(name: &str) -> KnockKey {
        KnockKey(name.to_string())
    }

    fn tap(knock: &mut Knock, code: &'static str, at: Instant, ms: u64) -> bool {
        let start = at + Duration::from_millis(ms);

        knock.hear(
            KeyEvent {
                code: Some(code),
                down: true,
            },
            start,
        );
        knock.hear(
            KeyEvent {
                code: Some(code),
                down: false,
            },
            start + Duration::from_millis(80),
        )
    }

    #[test]
    fn three_quick_taps_knock() {
        let start = Instant::now();
        let mut knock = Knock::new(key("ctrl"), 3);

        assert!(!tap(&mut knock, "ControlLeft", start, 0));
        assert!(!tap(&mut knock, "ControlRight", start, 250));
        assert!(tap(&mut knock, "ControlLeft", start, 500));
        assert!(!tap(&mut knock, "ControlLeft", start, 750));
    }

    #[test]
    fn slow_taps_held_keys_and_shortcuts_do_not_knock() {
        let start = Instant::now();
        let mut slow = Knock::new(key("ctrl"), 3);

        assert!(!tap(&mut slow, "ControlLeft", start, 0));
        assert!(!tap(&mut slow, "ControlLeft", start, 900));
        assert!(!tap(&mut slow, "ControlLeft", start, 1800));

        let mut shortcut = Knock::new(key("ctrl"), 3);

        assert!(!tap(&mut shortcut, "ControlLeft", start, 0));
        assert!(!tap(&mut shortcut, "ControlLeft", start, 200));
        shortcut.hear(
            KeyEvent {
                code: Some("KeyC"),
                down: true,
            },
            start + Duration::from_millis(300),
        );
        assert!(!tap(&mut shortcut, "ControlLeft", start, 400));

        let mut held = Knock::new(key("ctrl"), 2);

        held.hear(
            KeyEvent {
                code: Some("ControlLeft"),
                down: true,
            },
            start,
        );
        held.hear(
            KeyEvent {
                code: Some("ControlLeft"),
                down: true,
            },
            start + Duration::from_millis(200),
        );
        assert!(!held.hear(
            KeyEvent {
                code: Some("ControlLeft"),
                down: false
            },
            start + Duration::from_millis(600)
        ));
        assert!(!tap(&mut held, "ControlLeft", start, 700));
    }

    #[test]
    fn any_key_can_knock_and_only_that_key() {
        let start = Instant::now();
        let mut knock = Knock::new(key("CapsLock"), 3);

        assert!(!tap(&mut knock, "CapsLock", start, 0));
        assert!(!tap(&mut knock, "ShiftLeft", start, 200));
        assert!(!tap(&mut knock, "CapsLock", start, 400));
        assert!(!tap(&mut knock, "CapsLock", start, 600));
        assert!(tap(&mut knock, "CapsLock", start, 800));

        let mut letter = Knock::new(key("KeyQ"), 4);

        for ms in [0, 200, 400] {
            assert!(!tap(&mut letter, "KeyQ", start, ms));
        }

        assert!(tap(&mut letter, "KeyQ", start, 600));
    }
}
