//! Windows: the window's procedure is subclassed to drop `SC_KEYMENU`, the
//! request the default procedure sends itself when Alt is pressed and let go
//! alone (or with Space) in the window or its WebView2 page.

use tauri::WebviewWindow;
use windows::Win32::Foundation::{HWND, LPARAM, LRESULT, WPARAM};
use windows::Win32::UI::Shell::{DefSubclassProc, SetWindowSubclass};
use windows::Win32::UI::WindowsAndMessaging::{SC_KEYMENU, WM_SYSCOMMAND};

/// "DRPYMENU".
const SUBCLASS_ID: usize = 0x4452_5059_4d45_4e55;

pub fn keep_closed(window: &WebviewWindow) {
    let Ok(handle) = window.hwnd() else { return };
    let hwnd = handle.0 as isize;

    // A window is subclassed on the thread that made it.
    let _ = window.run_on_main_thread(move || {
        let _ = unsafe {
            SetWindowSubclass(
                HWND(hwnd as *mut core::ffi::c_void),
                Some(without_key_menu),
                SUBCLASS_ID,
                0,
            )
        };
    });
}

unsafe extern "system" fn without_key_menu(
    hwnd: HWND,
    message: u32,
    wparam: WPARAM,
    lparam: LPARAM,
    _id: usize,
    _data: usize,
) -> LRESULT {
    // The low four bits of a system command are the system's own.
    if message == WM_SYSCOMMAND && (wparam.0 as u32 & 0xFFF0) == SC_KEYMENU {
        return LRESULT(0);
    }

    unsafe { DefSubclassProc(hwnd, message, wparam, lparam) }
}
