//! Typing into a field a window draws itself (Blender's numbers, a game's boxes): a click there may not open the
//! field, and the keys meant for it would reach the window as shortcuts (Ctrl+A, digits). So the field's place is
//! compared before and after the click: nothing changed means it did not open, and nothing is typed.

use std::time::Duration;

use enigo::{Button, Direction, Keyboard};

use super::super::reach::{capture, press};
use super::super::settle;
use super::super::typing::{self, Via};
use super::super::{Action, Bounds};
use super::Hands;

/// Wider than its words, to see its box light up.
const FIELD_PADDING: i32 = 10;
const OPEN_PAUSE: Duration = Duration::from_millis(180);

impl Hands {
    /// `drawn`: words read off the picture when the target is a field the window draws itself, checked before typing.
    pub(super) fn press_at(
        &mut self,
        point: (i32, i32),
        area: Option<Bounds>,
        action: Action,
        text: Option<&str>,
        drawn: Option<Bounds>,
    ) -> Result<String, String> {
        let field = drawn
            .filter(|_| matches!(action, Action::Type | Action::Set))
            .and_then(|words| Some((words, self.field_print(words)?)));
        self.glide(point, area)?;
        self.acted_at.push(point);
        let held = self.held.clone();

        match action {
            Action::Hover => {}
            Action::Right => self.click(Button::Right, 1, &held)?,
            Action::Double => self.click(Button::Left, 2, &held)?,
            Action::Type | Action::Set => {
                press(self.input()?, Button::Left)?;

                if let Some((words, before)) = &field {
                    if !self.field_opened(*words, before) {
                        return Err("NOT DONE: the click did not open the field for editing (nothing changed where it was clicked), so nothing was typed. Try do: double on it, or point at it and press enter, then type".into());
                    }
                }

                let input = self.input()?;

                if action == Action::Set {
                    // Everything in the field is selected first, so the text replaces it.
                    let modifier = typing::shortcut_modifier();

                    input
                        .key(modifier, Direction::Press)
                        .map_err(|error| error.to_string())?;
                    input
                        .key(typing::letter_key('a'), Direction::Click)
                        .map_err(|error| error.to_string())?;
                    input
                        .key(modifier, Direction::Release)
                        .map_err(|error| error.to_string())?;
                }

                if let Some(text) = text.filter(|text| !text.is_empty()) {
                    let typed = self.type_text(text, Via::Keys)?;
                    let reads = field
                        .as_ref()
                        .and_then(|(words, _)| self.field_reads(*words))
                        .map(|read| format!("; the field now reads \"{read}\""))
                        .unwrap_or_default();

                    return Ok(format!(
                        "{}{reads}",
                        format!("{action:?} at its place, {}", typed.describe()).to_lowercase()
                    ));
                }
            }
            _ => self.click(Button::Left, 1, &held)?,
        }

        let with = if held.is_empty() {
            String::new()
        } else {
            format!(" holding {}", super::super::keys::names(&held))
        };

        Ok(format!("{action:?} at its place{with}").to_lowercase())
    }

    pub(super) fn field_print(&self, words: Bounds) -> Option<Vec<u8>> {
        capture(&padded(words))
            .ok()
            .map(|(picture, _)| settle::print(&picture))
    }

    pub(super) fn field_opened(&self, words: Bounds, before: &[u8]) -> bool {
        std::thread::sleep(OPEN_PAUSE);

        self.field_print(words)
            .is_none_or(|after| settle::differs(before, &after))
    }

    pub(super) fn field_reads(&mut self, words: Bounds) -> Option<String> {
        let (picture, origin) = capture(&padded(words)).ok()?;
        let read = self.platform.read_text(&picture, origin).ok()?;
        let text = read
            .iter()
            .map(|word| word.text.as_str())
            .collect::<Vec<_>>()
            .join(" ");

        (!text.trim().is_empty()).then_some(text)
    }
}

fn padded(words: Bounds) -> Bounds {
    Bounds {
        x: words.x - FIELD_PADDING,
        y: words.y - FIELD_PADDING / 2,
        width: words.width + FIELD_PADDING * 2,
        height: words.height + FIELD_PADDING,
    }
}
