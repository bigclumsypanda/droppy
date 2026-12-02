//! Page points are CSS pixels, desktop points physical pixels. How a page sits in its window differs by system (a
//! title bar drawn by the system or not, full-screen spaces).

use tauri::WebviewWindow;

#[cfg(target_os = "macos")]
mod macos;
#[cfg(not(any(windows, target_os = "macos")))]
mod unsupported;
#[cfg(windows)]
mod windows;

pub trait PageGeometry: Send + Sync {
    /// None when it cannot be told.
    fn to_desktop(&self, window: &WebviewWindow, at: (f64, f64)) -> Option<(i32, i32)>;

    /// Shown, not minimized.
    fn on_screen(&self, window: &WebviewWindow) -> bool {
        window.is_visible().unwrap_or(false) && !window.is_minimized().unwrap_or(false)
    }
}

fn by_content(window: &WebviewWindow, at: (f64, f64)) -> Option<(i32, i32)> {
    let corner = window.inner_position().ok()?;
    let scale = window.scale_factor().ok()?;

    Some((
        corner.x + (at.0 * scale).round() as i32,
        corner.y + (at.1 * scale).round() as i32,
    ))
}

pub fn current() -> Box<dyn PageGeometry> {
    #[cfg(windows)]
    return Box::new(windows::WindowsPages);

    #[cfg(target_os = "macos")]
    return Box::new(macos::MacPages);

    #[cfg(not(any(windows, target_os = "macos")))]
    return Box::new(unsupported::Unsupported);
}
