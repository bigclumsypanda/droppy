//! A program running with more rights than Droppy (as administrator) gets none of Droppy's clicks, keys or control
//! actions: the hands say so before acting instead of acting into nothing.

use super::super::{Control, WindowInfo};
use super::Hands;

impl Hands {
    /// A window run as administrator in front can keep another from coming forward: then that is said, not only that the
    /// front was refused.
    pub(super) fn front_for_keys(&mut self) -> Result<(), String> {
        let brought = self.bring_front();
        self.refuse_kept_out(None)?;

        brought
    }

    /// None, instead of the system's refusal, for a window out of reach; its look says why (`notes`) and still has the
    /// words off its picture.
    pub(super) fn controls_of(&mut self, window: &WindowInfo) -> Result<Vec<Control>, String> {
        match self.platform.controls(window.handle) {
            Err(_) if self.platform.above_us(window.handle) => Ok(Vec::new()),
            read => read,
        }
    }

    /// The window under `point` for the mouse, the one in front for keys (`None`).
    pub(super) fn refuse_kept_out(&mut self, point: Option<(i32, i32)>) -> Result<(), String> {
        let Some(handle) = self.platform.receiver(point) else {
            return Ok(());
        };

        if !self.platform.above_us(handle) {
            return Ok(());
        }

        let window = self
            .platform
            .windows()
            .ok()
            .and_then(|windows| windows.into_iter().find(|window| window.handle == handle));

        Err(kept_out(window.as_ref()))
    }

    pub(super) fn notes(&mut self, window: &WindowInfo) -> Option<String> {
        let notes: Vec<String> = self
            .platform
            .keyboard(window.handle)
            .into_iter()
            .chain(self.platform.above_us(window.handle).then(|| {
                "this window runs as administrator, with more rights than Droppy: Windows lets none of Droppy's clicks, \
                 keys or control actions into it; ask the user to do what it needs"
                    .to_string()
            }))
            .collect();

        (!notes.is_empty()).then(|| notes.join("\n"))
    }
}

fn kept_out(window: Option<&WindowInfo>) -> String {
    let which = window.map_or_else(
        || "the window there".to_string(),
        |window| format!("\"{}\" ({})", window.title, window.app),
    );

    format!(
        "{which} runs as administrator, with more rights than Droppy: Windows lets none of Droppy's clicks, keys or \
         control actions into it, so nothing was done. Looking at it (screen_look, screen_shot) still works; ask the \
         user to do this step in it themselves"
    )
}
