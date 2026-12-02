//! Other systems: where the content starts is taken as the system says; the
//! floating Droppy then flies as near the companion as that allows.

use tauri::WebviewWindow;

use super::PageGeometry;

pub struct Unsupported;

impl PageGeometry for Unsupported {
    fn to_desktop(&self, window: &WebviewWindow, at: (f64, f64)) -> Option<(i32, i32)> {
        super::by_content(window, at)
    }
}
