//! A system without its own way yet: Droppy's window asks for the front the ordinary way, and the
//! window the user was in is not given it back by hand (the system does that as Droppy's window hides).

use tauri::WebviewWindow;

use super::Foreground;

pub struct Unsupported;

impl Foreground for Unsupported {
    fn remember(&self) -> Option<isize> {
        None
    }

    fn take(&self, window: &WebviewWindow) {
        let _ = window.set_focus();
    }

    fn give_back(&self, _window: isize) {}
}
