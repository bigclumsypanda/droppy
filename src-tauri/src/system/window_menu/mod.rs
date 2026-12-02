//! A lone Alt (two summon the launcher) opened Windows' window menu over the user's work; `keep_closed` stops only the
//! keyboard from opening it, the mouse and Alt+F4 work as before.

#[cfg(windows)]
mod windows;

#[cfg(windows)]
pub use windows::keep_closed;

#[cfg(not(windows))]
pub fn keep_closed(_window: &tauri::WebviewWindow) {}
