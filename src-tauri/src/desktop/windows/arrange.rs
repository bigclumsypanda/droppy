//! Windows sizes a window with an invisible border around its visible frame; it is added here so the frame lands
//! where asked. Moving and sizing never bring a window forward.

use windows::Win32::Foundation::{HWND, LPARAM, POINT, RECT, WPARAM};
use windows::Win32::Graphics::Gdi::{
    GetMonitorInfoW, MonitorFromPoint, MONITORINFO, MONITOR_DEFAULTTONULL,
};
use windows::Win32::UI::WindowsAndMessaging::{
    GetWindowRect, GetWindowThreadProcessId, IsIconic, IsZoomed, PostMessageW, SetWindowPos,
    ShowWindow, SWP_NOACTIVATE, SWP_NOOWNERZORDER, SWP_NOZORDER, SW_MAXIMIZE, SW_MINIMIZE,
    SW_RESTORE, SW_SHOWNOACTIVATE, WM_CLOSE,
};

use super::list;
use crate::desktop::screens::{self, Screen};
use crate::desktop::{Arrange, Bounds};

/// Windows takes this long to restore a window before it is placed.
const RESTORE_PAUSE: std::time::Duration = std::time::Duration::from_millis(120);

pub fn arrange(window: HWND, how: Arrange) -> Result<(), String> {
    if list::is_taskbar(window) {
        return Err("the taskbar stays where Windows keeps it".into());
    }

    match how {
        Arrange::Front => list::focus(window),
        Arrange::Minimize => show(window, SW_MINIMIZE),
        Arrange::Maximize => show(window, SW_MAXIMIZE),
        Arrange::Restore => show(window, SW_RESTORE),
        Arrange::Close => unsafe { PostMessageW(Some(window), WM_CLOSE, WPARAM(0), LPARAM(0)) }
            .map_err(|error| {
                format!("Windows did not pass the window the request to close: {error}")
            }),
        Arrange::Place(frame) => place(window, frame),
    }
}

pub fn maximized(window: HWND) -> bool {
    unsafe { IsZoomed(window) }.as_bool()
}

pub fn process_of(window: HWND) -> Option<u32> {
    let mut process = 0u32;
    unsafe { GetWindowThreadProcessId(window, Some(&mut process)) };

    (process != 0).then_some(process)
}

pub fn screens() -> Vec<Screen> {
    screens::all()
        .into_iter()
        .map(|screen| Screen {
            work: work_area(screen.bounds).unwrap_or(screen.bounds),
            ..screen
        })
        .collect()
}

fn work_area(bounds: Bounds) -> Option<Bounds> {
    let (x, y) = bounds.center();
    let monitor = unsafe { MonitorFromPoint(POINT { x, y }, MONITOR_DEFAULTTONULL) };

    if monitor.is_invalid() {
        return None;
    }

    let mut info = MONITORINFO {
        cbSize: size_of::<MONITORINFO>() as u32,
        ..Default::default()
    };

    unsafe { GetMonitorInfoW(monitor, &mut info) }
        .as_bool()
        .then_some(Bounds {
            x: info.rcWork.left,
            y: info.rcWork.top,
            width: info.rcWork.right - info.rcWork.left,
            height: info.rcWork.bottom - info.rcWork.top,
        })
}

fn show(
    window: HWND,
    how: windows::Win32::UI::WindowsAndMessaging::SHOW_WINDOW_CMD,
) -> Result<(), String> {
    // The answer says whether it was visible before, not whether it worked: the window is read again after.
    let _ = unsafe { ShowWindow(window, how) };

    Ok(())
}

/// Restored without coming forward when maximized or minimized, and placed again once when a screen of another scale
/// resized it on the way.
fn place(window: HWND, frame: Bounds) -> Result<(), String> {
    unsafe {
        if IsIconic(window).as_bool() || IsZoomed(window).as_bool() {
            let _ = ShowWindow(window, SW_SHOWNOACTIVATE);
            std::thread::sleep(RESTORE_PAUSE);
        }
    }

    for _ in 0..2 {
        let border = border(window);
        let placed = unsafe {
            SetWindowPos(
                window,
                None,
                frame.x - border.left,
                frame.y - border.top,
                frame.width + border.left + border.right,
                frame.height + border.top + border.bottom,
                SWP_NOZORDER | SWP_NOACTIVATE | SWP_NOOWNERZORDER,
            )
        };

        placed.map_err(|error| format!("Windows did not let the window move: {error}"))?;

        if list::frame(window) == frame {
            break;
        }

        std::thread::sleep(RESTORE_PAUSE);
    }

    Ok(())
}

/// The invisible resize border on each side.
fn border(window: HWND) -> RECT {
    let mut whole = RECT::default();
    let _ = unsafe { GetWindowRect(window, &mut whole) };
    let frame = list::frame(window);

    RECT {
        left: (frame.x - whole.left).max(0),
        top: (frame.y - whole.top).max(0),
        right: (whole.right - (frame.x + frame.width)).max(0),
        bottom: (whole.bottom - (frame.y + frame.height)).max(0),
    }
}
