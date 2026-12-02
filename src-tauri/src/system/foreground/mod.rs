use tauri::WebviewWindow;

#[cfg(target_os = "macos")]
mod macos;
#[cfg(not(any(windows, target_os = "macos")))]
mod unsupported;
#[cfg(windows)]
mod windows;

pub trait Foreground: Send + Sync {
    /// A system handle: a window on Windows, a program's process on macOS.
    fn remember(&self) -> Option<isize>;

    /// Even when the system keeps the front for the program the user is in (a window summoned by a key the system did
    /// not give Droppy).
    fn take(&self, window: &WebviewWindow);

    /// If it is still there.
    fn give_back(&self, window: isize);

    /// Whether the menu must wait until Droppy is in front (`wait_for_front`); a system that shows menus for programs in
    /// the background needs nothing.
    fn ready_for_menu(&self, _window: &WebviewWindow) -> bool {
        false
    }

    /// Off the main thread, a moment at most.
    fn wait_for_front(&self) {}
}

pub fn current() -> Box<dyn Foreground> {
    #[cfg(windows)]
    return Box::new(windows::WindowsForeground);

    #[cfg(target_os = "macos")]
    return Box::new(macos::MacForeground);

    #[cfg(not(any(windows, target_os = "macos")))]
    return Box::new(unsupported::Unsupported);
}
