//! Heard but never taken. Keys are named by their place as the web names them (`ControlLeft`, `KeyQ`), the same on
//! every system and layout. Keys a program typed (Droppy's own hands among them) are not heard.

use std::sync::mpsc::Sender;

#[cfg(target_os = "macos")]
mod macos;
#[cfg(not(any(windows, target_os = "macos")))]
mod unsupported;
#[cfg(windows)]
mod windows;

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct KeyEvent {
    pub code: Option<&'static str>,
    /// Repeated while held.
    pub down: bool,
}

pub trait KeyWatch: Send {
    fn start(&mut self, heard: Sender<KeyEvent>) -> Result<(), String>;

    fn stop(&mut self);
}

/// As the system itself has it.
pub fn modifiers_held() -> bool {
    #[cfg(windows)]
    return windows::modifiers_held();

    #[cfg(target_os = "macos")]
    return macos::modifiers_held();

    #[cfg(not(any(windows, target_os = "macos")))]
    return false;
}

pub fn watcher() -> Box<dyn KeyWatch> {
    #[cfg(windows)]
    return Box::new(windows::RawKeys::default());

    #[cfg(target_os = "macos")]
    return Box::new(macos::EventTap::default());

    #[cfg(not(any(windows, target_os = "macos")))]
    return Box::new(unsupported::Unsupported);
}
