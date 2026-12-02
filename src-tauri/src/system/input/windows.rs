use std::time::Duration;

use windows::Win32::Foundation::{HWND, POINT};
use windows::Win32::System::SystemInformation::GetTickCount;
use windows::Win32::UI::Input::KeyboardAndMouse::{GetLastInputInfo, LASTINPUTINFO};
use windows::Win32::UI::WindowsAndMessaging::{
    GetAncestor, GetForegroundWindow, GetWindowThreadProcessId, WindowFromPoint, GA_ROOT,
};

use super::UserInput;

pub struct WindowsInput;

impl UserInput for WindowsInput {
    fn idle(&self) -> Option<Duration> {
        let mut info = LASTINPUTINFO {
            cbSize: size_of::<LASTINPUTINFO>() as u32,
            dwTime: 0,
        };

        // SAFETY: a plain query into a struct sized as the system expects.
        if !unsafe { GetLastInputInfo(&mut info) }.as_bool() {
            return None;
        }

        // Both count milliseconds since the system started, wrapping together.
        let now = unsafe { GetTickCount() };

        Some(Duration::from_millis(u64::from(
            now.wrapping_sub(info.dwTime),
        )))
    }

    fn process_at(&self, (x, y): (i32, i32)) -> Option<u32> {
        // SAFETY: plain queries; a point over nothing answers an empty handle.
        let window = unsafe { WindowFromPoint(POINT { x, y }) };

        if window.is_invalid() {
            return None;
        }

        process(unsafe { GetAncestor(window, GA_ROOT) })
    }

    fn front_process(&self) -> Option<u32> {
        process(unsafe { GetForegroundWindow() })
    }
}

fn process(window: HWND) -> Option<u32> {
    if window.is_invalid() {
        return None;
    }

    let mut process = 0u32;
    unsafe { GetWindowThreadProcessId(window, Some(&mut process)) };

    (process != 0).then_some(process)
}
