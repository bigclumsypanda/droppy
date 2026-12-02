//! Out of captures: the launcher's bar always; Droppy and the glow only while the agent takes its own pictures.

use tauri::{PhysicalSize, WebviewWindow};

#[cfg(windows)]
pub(crate) fn hide_from_capture(window: &WebviewWindow) {
    use windows::Win32::Foundation::HWND;
    use windows::Win32::UI::WindowsAndMessaging::{
        SetWindowDisplayAffinity, WDA_EXCLUDEFROMCAPTURE,
    };

    if let Ok(handle) = window.hwnd() {
        // Windows 10 2004 and later; earlier ones leave the window in pictures, which is harmless.
        let _ = unsafe { SetWindowDisplayAffinity(HWND(handle.0), WDA_EXCLUDEFROMCAPTURE) };
    }
}

#[cfg(target_os = "macos")]
pub(crate) fn hide_from_capture(window: &WebviewWindow) {
    // Development only: `DROPPY_OVERLAY_IN_CAPTURE` leaves them in, to film how they move.
    if cfg!(debug_assertions) && std::env::var_os("DROPPY_OVERLAY_IN_CAPTURE").is_some() {
        return;
    }

    let _ = window.set_content_protected(true);
}

#[cfg(not(any(windows, target_os = "macos")))]
pub(crate) fn hide_from_capture(_window: &WebviewWindow) {}

#[cfg(windows)]
pub(crate) fn out_of_capture(window: &WebviewWindow, out: bool) {
    use windows::Win32::Foundation::HWND;
    use windows::Win32::UI::WindowsAndMessaging::{
        SetWindowDisplayAffinity, WDA_EXCLUDEFROMCAPTURE, WDA_NONE,
    };

    if let Ok(handle) = window.hwnd() {
        let affinity = if out {
            WDA_EXCLUDEFROMCAPTURE
        } else {
            WDA_NONE
        };
        let _ = unsafe { SetWindowDisplayAffinity(HWND(handle.0), affinity) };
    }
}

#[cfg(target_os = "macos")]
pub(crate) fn out_of_capture(window: &WebviewWindow, out: bool) {
    let _ = window.set_content_protected(out);
}

#[cfg(not(any(windows, target_os = "macos")))]
pub(crate) fn out_of_capture(_window: &WebviewWindow, _out: bool) {}

/// Windows 11 draws a thin rounded border around a window without a frame: these are see-through, so none.
#[cfg(windows)]
pub(crate) fn without_frame(window: &WebviewWindow) {
    use std::ffi::c_void;

    use windows::Win32::Foundation::HWND;
    use windows::Win32::Graphics::Dwm::{
        DwmSetWindowAttribute, DWMWA_BORDER_COLOR, DWMWA_COLOR_NONE,
        DWMWA_WINDOW_CORNER_PREFERENCE, DWMWCP_DONOTROUND,
    };

    let Ok(handle) = window.hwnd() else { return };
    let hwnd = HWND(handle.0);
    let none = DWMWA_COLOR_NONE;
    let square = DWMWCP_DONOTROUND;

    unsafe {
        let _ = DwmSetWindowAttribute(
            hwnd,
            DWMWA_BORDER_COLOR,
            &none as *const u32 as *const c_void,
            4,
        );
        let _ = DwmSetWindowAttribute(
            hwnd,
            DWMWA_WINDOW_CORNER_PREFERENCE,
            &square as *const _ as *const c_void,
            4,
        );
    }
}

/// macOS keeps an app's ordinary window off other desktops and full-screen programs: these become non-activating
/// panels (`panel`).
#[cfg(target_os = "macos")]
pub(crate) fn without_frame(window: &WebviewWindow) {
    let shown = window.clone();

    // AppKit windows are changed on the main thread only.
    let _ = window.run_on_main_thread(move || {
        let Ok(pointer) = shown.ns_window() else {
            return;
        };

        if pointer.is_null() {
            return;
        }

        // SAFETY: the window lives as long as `shown`, which this closure holds.
        let window = unsafe { &*pointer.cast::<objc2_app_kit::NSWindow>() };

        super::panel::float_everywhere(window);
        super::panel::stay_through_swipes(window);
    });
    let _ = window.with_webview(|webview| super::panel::keep_drawing(webview.inner()));
}

#[cfg(not(any(windows, target_os = "macos")))]
pub(crate) fn without_frame(_window: &WebviewWindow) {}

/// macOS: back onto Droppy's own Space, which hiding took it off (`panel::stay_through_swipes`).
#[cfg(target_os = "macos")]
pub(crate) fn after_show(window: &WebviewWindow) {
    let shown = window.clone();

    let _ = window.run_on_main_thread(move || {
        let Ok(pointer) = shown.ns_window() else {
            return;
        };

        if !pointer.is_null() {
            // SAFETY: the window lives as long as `shown`, which this closure holds.
            super::panel::stay_through_swipes(unsafe {
                &*pointer.cast::<objc2_app_kit::NSWindow>()
            });
        }
    });
}

#[cfg(not(target_os = "macos"))]
pub(crate) fn after_show(_window: &WebviewWindow) {}

/// Windows takes a frameless topmost window over a whole screen for a full-screen program and puts the taskbar away;
/// one pixel row short, the glow is not one.
#[cfg(windows)]
pub(crate) fn glow_size(screen: PhysicalSize<u32>) -> PhysicalSize<u32> {
    PhysicalSize::new(screen.width, screen.height.saturating_sub(1).max(1))
}

#[cfg(not(windows))]
pub(crate) fn glow_size(screen: PhysicalSize<u32>) -> PhysicalSize<u32> {
    screen
}

#[cfg(all(test, windows))]
mod tests {
    use super::*;

    #[test]
    fn the_glow_is_one_row_short_of_the_screen_so_windows_keeps_the_taskbar() {
        assert_eq!(
            glow_size(PhysicalSize::new(1920, 1080)),
            PhysicalSize::new(1920, 1079)
        );
        assert_eq!(glow_size(PhysicalSize::new(4, 1)), PhysicalSize::new(4, 1));
    }
}
