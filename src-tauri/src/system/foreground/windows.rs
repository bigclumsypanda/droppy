//! Windows lets a program take the front only while it holds it or was just
//! given input. Joined for a moment to the input of the window in front, Droppy
//! counts as that program. (A synthetic Alt press, the usual fallback, is not
//! used: it puts the window it lands on into menu mode, and the bar loses its
//! focus at once.)

use std::ffi::c_void;

use tauri::WebviewWindow;
use windows::Win32::Foundation::HWND;
use windows::Win32::System::Threading::{AttachThreadInput, GetCurrentThreadId};
use windows::Win32::UI::WindowsAndMessaging::{
    BringWindowToTop, GetForegroundWindow, GetWindowThreadProcessId, IsWindow, SetForegroundWindow,
};

use super::Foreground;

pub struct WindowsForeground;

impl Foreground for WindowsForeground {
    fn remember(&self) -> Option<isize> {
        let front = unsafe { GetForegroundWindow() };

        (!front.is_invalid()).then_some(front.0 as isize)
    }

    fn take(&self, window: &WebviewWindow) {
        if let Ok(handle) = window.hwnd() {
            bring(HWND(handle.0));
        }

        let _ = window.set_focus();
    }

    fn give_back(&self, window: isize) {
        let window = HWND(window as *mut c_void);

        if unsafe { IsWindow(Some(window)) }.as_bool() {
            bring(window);
        }
    }
}

fn bring(window: HWND) {
    unsafe {
        let front = GetForegroundWindow();

        if front == window {
            return;
        }

        let own = GetCurrentThreadId();
        let theirs = GetWindowThreadProcessId(front, None);
        let joined = theirs != 0 && theirs != own && AttachThreadInput(own, theirs, true).as_bool();

        let _ = BringWindowToTop(window);
        let _ = SetForegroundWindow(window);

        if joined {
            let _ = AttachThreadInput(own, theirs, false);
        }
    }
}
