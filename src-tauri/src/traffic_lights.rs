//! The native lights vanish while inactive or sit on another baseline than the web title bar, so it draws its own
//! (`WindowTitleBar`). Public API only (`standardWindowButton:`/`setHidden:`), no swizzling.

use objc2_app_kit::{NSWindow, NSWindowButton};
use tauri::Manager;

pub fn hide_native_traffic_lights(app: &tauri::AppHandle) {
    let Some(window) = app.get_webview_window("main") else {
        log::debug!("traffic lights: main window is not available yet");
        return;
    };

    let ns_window = match window.ns_window() {
        Ok(ptr) if !ptr.is_null() => ptr as *const NSWindow,
        _ => {
            log::debug!("traffic lights: cannot resolve the native window");
            return;
        }
    };

    // The lookup above borrows the native window for the duration of this
    // call; nothing here retains it or outlives the setup hook.
    let window = unsafe { &*ns_window };

    for button in [
        NSWindowButton::CloseButton,
        NSWindowButton::MiniaturizeButton,
        NSWindowButton::ZoomButton,
    ] {
        if let Some(view) = window.standardWindowButton(button) {
            view.setHidden(true);
        }
    }
}
