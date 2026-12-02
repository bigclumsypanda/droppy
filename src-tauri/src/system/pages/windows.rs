//! Windows: the main window draws its own frame, so its client area (where
//! the page starts) is its inner position; a minimized window is parked off
//! the screen (at -32000) and is not on it, also in the moment before it says
//! it is minimized or after it says it is restored.

use tauri::WebviewWindow;

use super::PageGeometry;

pub struct WindowsPages;

/// Where Windows parks a minimized window: no screen reaches this far.
const PARKED: i32 = -30_000;

impl PageGeometry for WindowsPages {
    fn to_desktop(&self, window: &WebviewWindow, at: (f64, f64)) -> Option<(i32, i32)> {
        super::by_content(window, at)
    }

    fn on_screen(&self, window: &WebviewWindow) -> bool {
        window.is_visible().unwrap_or(false)
            && !window.is_minimized().unwrap_or(false)
            && window
                .outer_position()
                .is_ok_and(|corner| corner.x > PARKED && corner.y > PARKED)
    }
}
