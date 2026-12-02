//! macOS: the page starts under the system's title bar, which the content
//! position already leaves out; a window on another Space or in a
//! full-screen Space of its own is not on this screen.

use tauri::WebviewWindow;

use super::PageGeometry;

pub struct MacPages;

impl PageGeometry for MacPages {
    fn to_desktop(&self, window: &WebviewWindow, at: (f64, f64)) -> Option<(i32, i32)> {
        super::by_content(window, at)
    }

    fn on_screen(&self, window: &WebviewWindow) -> bool {
        window.is_visible().unwrap_or(false)
            && !window.is_minimized().unwrap_or(false)
            && !window.is_fullscreen().unwrap_or(false)
    }
}
