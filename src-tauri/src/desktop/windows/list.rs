use std::ffi::c_void;

use windows::core::{BOOL, PWSTR};
use windows::Win32::Foundation::{CloseHandle, HWND, LPARAM, RECT};
use windows::Win32::Graphics::Dwm::{
    DwmGetWindowAttribute, DWMWA_CLOAKED, DWMWA_EXTENDED_FRAME_BOUNDS,
};
use windows::Win32::System::Threading::{
    GetCurrentProcessId, OpenProcess, QueryFullProcessImageNameW, PROCESS_NAME_WIN32,
    PROCESS_QUERY_LIMITED_INFORMATION,
};
use windows::Win32::UI::Input::KeyboardAndMouse::{keybd_event, KEYEVENTF_KEYUP, VK_MENU};
use windows::Win32::UI::WindowsAndMessaging::{
    BringWindowToTop, EnumWindows, GetClassNameW, GetForegroundWindow, GetWindowLongW,
    GetWindowRect, GetWindowTextW, GetWindowThreadProcessId, IsIconic, IsWindowVisible,
    SetForegroundWindow, ShowWindow, GWL_EXSTYLE, SW_RESTORE, WS_EX_TOOLWINDOW,
};

use crate::desktop::{Bounds, WindowInfo};

/// The main screen's, then one on each other screen.
pub(super) const TASKBAR_CLASSES: [&str; 2] = ["Shell_TrayWnd", "Shell_SecondaryTrayWnd"];

pub fn hwnd(handle: i64) -> HWND {
    HWND(handle as isize as *mut c_void)
}

pub fn foreground() -> HWND {
    unsafe { GetForegroundWindow() }
}

/// Then the taskbars, so the agent can look at, point to and mark them too; listed last, as the window in front must
/// stay first.
pub fn windows() -> Result<Vec<WindowInfo>, String> {
    let mut found: Vec<HWND> = Vec::new();

    unsafe extern "system" fn collect(window: HWND, list: LPARAM) -> BOOL {
        let found = unsafe { &mut *(list.0 as *mut Vec<HWND>) };
        found.push(window);

        BOOL(1)
    }

    unsafe { EnumWindows(Some(collect), LPARAM(&mut found as *mut Vec<HWND> as isize)) }
        .map_err(|error| error.to_string())?;

    let own = unsafe { GetCurrentProcessId() };
    let mut taskbars: Vec<HWND> = found
        .iter()
        .copied()
        .filter(|window| is_taskbar(*window))
        .collect();
    // The main screen's first, whatever their order on the screen.
    taskbars.sort_by_key(|window| class(*window) != TASKBAR_CLASSES[0]);
    let taskbars = taskbars
        .into_iter()
        .filter_map(taskbar)
        .enumerate()
        .map(|(index, window)| WindowInfo {
            title: taskbar_title(index),
            ..window
        });

    Ok(found
        .into_iter()
        .filter_map(|window| describe(window, own))
        .chain(taskbars)
        .collect())
}

/// `Taskbar`, then `Taskbar 2` and on.
fn taskbar_title(index: usize) -> String {
    match index {
        0 => "Taskbar".into(),
        _ => format!("Taskbar {}", index + 1),
    }
}

fn class(window: HWND) -> String {
    let mut name = [0u16; 64];
    // SAFETY: the buffer outlives the call, which writes at most its length.
    let length = unsafe { GetClassNameW(window, &mut name) };

    String::from_utf16_lossy(&name[..length.max(0) as usize])
}

/// Always over the other windows, so it is never brought to the front.
pub(super) fn is_taskbar(window: HWND) -> bool {
    TASKBAR_CLASSES.contains(&class(window).as_str())
}

/// An untitled tool window, which `describe` leaves out; none while hidden (slid off its screen but a strip).
fn taskbar(window: HWND) -> Option<WindowInfo> {
    let bounds = frame(window);

    if !unsafe { IsWindowVisible(window) }.as_bool() || !mostly_on(bounds, screen_of(bounds)?) {
        return None;
    }

    let mut process = 0u32;
    unsafe { GetWindowThreadProcessId(window, Some(&mut process)) };

    Some(WindowInfo {
        handle: window.0 as isize as i64,
        title: String::new(),
        app: program(process).unwrap_or_default(),
        minimized: false,
        bounds,
    })
}

/// Untitled and tool windows included, which `windows` leaves out; cloaked and empty ones not.
pub fn popups(owner: i64) -> Vec<Bounds> {
    let mut found: Vec<HWND> = Vec::new();

    unsafe extern "system" fn collect(window: HWND, list: LPARAM) -> BOOL {
        let found = unsafe { &mut *(list.0 as *mut Vec<HWND>) };
        found.push(window);

        BOOL(1)
    }

    if unsafe { EnumWindows(Some(collect), LPARAM(&mut found as *mut Vec<HWND> as isize)) }.is_err()
    {
        return Vec::new();
    }

    let owner = hwnd(owner);
    let mut program = 0u32;
    unsafe { GetWindowThreadProcessId(owner, Some(&mut program)) };

    found
        .into_iter()
        .take_while(|window| *window != owner)
        .filter(|window| unsafe {
            let mut process = 0u32;
            GetWindowThreadProcessId(*window, Some(&mut process));
            let mut cloaked = 0u32;
            let _ = DwmGetWindowAttribute(
                *window,
                DWMWA_CLOAKED,
                &mut cloaked as *mut u32 as *mut c_void,
                4,
            );

            process == program && IsWindowVisible(*window).as_bool() && cloaked == 0
        })
        .map(frame)
        .filter(|bounds| !bounds.is_empty())
        .collect()
}

/// None for hidden, tool, cloaked, untitled or Droppy's own windows.
fn describe(window: HWND, own: u32) -> Option<WindowInfo> {
    unsafe {
        if !IsWindowVisible(window).as_bool()
            || GetWindowLongW(window, GWL_EXSTYLE) as u32 & WS_EX_TOOLWINDOW.0 != 0
        {
            return None;
        }

        let mut cloaked = 0u32;
        let _ = DwmGetWindowAttribute(
            window,
            DWMWA_CLOAKED,
            &mut cloaked as *mut u32 as *mut c_void,
            4,
        );

        if cloaked != 0 {
            return None;
        }

        let mut title = [0u16; 512];
        let length = GetWindowTextW(window, &mut title);

        if length <= 0 {
            return None;
        }

        let mut process = 0u32;
        GetWindowThreadProcessId(window, Some(&mut process));

        if process == own {
            return None;
        }

        Some(WindowInfo {
            handle: window.0 as isize as i64,
            title: String::from_utf16_lossy(&title[..length as usize]),
            app: program(process).unwrap_or_default(),
            minimized: IsIconic(window).as_bool(),
            bounds: frame(window),
        })
    }
}

/// The nearest when off every screen; physical pixels.
fn screen_of(bounds: Bounds) -> Option<Bounds> {
    let (x, y) = bounds.center();
    let monitor = xcap::Monitor::from_point(x, y)
        .or_else(|_| xcap::Monitor::from_point(bounds.x.max(0), bounds.y.max(0)))
        .ok()?;

    Some(Bounds {
        x: monitor.x().ok()?,
        y: monitor.y().ok()?,
        width: monitor.width().ok()? as i32,
        height: monitor.height().ok()? as i32,
    })
}

fn mostly_on(bounds: Bounds, screen: Bounds) -> bool {
    let width = (bounds.x + bounds.width).min(screen.x + screen.width) - bounds.x.max(screen.x);
    let height = (bounds.y + bounds.height).min(screen.y + screen.height) - bounds.y.max(screen.y);
    let shown = i64::from(width.max(0)) * i64::from(height.max(0));
    let whole = i64::from(bounds.width.max(0)) * i64::from(bounds.height.max(0));

    whole > 0 && shown * 2 >= whole
}

/// Without the invisible resize border, in physical pixels.
pub fn frame(window: HWND) -> Bounds {
    let mut rect = RECT::default();
    let visible = unsafe {
        DwmGetWindowAttribute(
            window,
            DWMWA_EXTENDED_FRAME_BOUNDS,
            &mut rect as *mut RECT as *mut c_void,
            size_of::<RECT>() as u32,
        )
    };

    if visible.is_err() {
        let _ = unsafe { GetWindowRect(window, &mut rect) };
    }

    Bounds {
        x: rect.left,
        y: rect.top,
        width: rect.right - rect.left,
        height: rect.bottom - rect.top,
    }
}

fn program(process: u32) -> Option<String> {
    unsafe {
        let handle = OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, false, process).ok()?;
        let mut path = [0u16; 1024];
        let mut length = path.len() as u32;
        let read = QueryFullProcessImageNameW(
            handle,
            PROCESS_NAME_WIN32,
            PWSTR(path.as_mut_ptr()),
            &mut length,
        );
        let _ = CloseHandle(handle);
        read.ok()?;

        let full = String::from_utf16_lossy(&path[..length as usize]);

        full.rsplit(['\\', '/']).next().map(str::to_lowercase)
    }
}

/// Windows lets a program take the front only when it holds it or the user just pressed a key, so a lone Alt press
/// stands in for one.
pub fn focus(window: HWND) -> Result<(), String> {
    // A taskbar stands over every window and a click reaches it as it is: bringing it forward would only take the keys
    // from the user's window.
    if is_taskbar(window) {
        return Ok(());
    }

    unsafe {
        if IsIconic(window).as_bool() {
            let _ = ShowWindow(window, SW_RESTORE);
        }

        // In front already, or one of its own windows is (a menu, a dialog): leave it, or the menu would close.
        if same_program(GetForegroundWindow(), window) {
            return Ok(());
        }

        for _ in 0..3 {
            if !SetForegroundWindow(window).as_bool() {
                keybd_event(VK_MENU.0 as u8, 0, Default::default(), 0);
                keybd_event(VK_MENU.0 as u8, 0, KEYEVENTF_KEYUP, 0);
                let _ = SetForegroundWindow(window);
            }

            let _ = BringWindowToTop(window);
            std::thread::sleep(std::time::Duration::from_millis(60));

            if same_program(GetForegroundWindow(), window) {
                return Ok(());
            }
        }
    }

    // Keys sent now would land in another program: refuse instead.
    Err("Windows did not let that window come to the front; nothing was pressed. Click on it with screen_act first".into())
}

fn same_program(first: HWND, second: HWND) -> bool {
    if first == second {
        return true;
    }

    let (mut one, mut other) = (0u32, 0u32);

    unsafe {
        GetWindowThreadProcessId(first, Some(&mut one));
        GetWindowThreadProcessId(second, Some(&mut other));
    }

    one != 0 && one == other
}

#[cfg(test)]
mod tests {
    use super::*;

    fn rect(x: i32, y: i32, width: i32, height: i32) -> Bounds {
        Bounds {
            x,
            y,
            width,
            height,
        }
    }

    #[test]
    fn a_taskbar_slid_off_its_screen_is_hidden() {
        let screen = rect(0, 0, 2048, 1152);

        assert!(mostly_on(rect(0, 1104, 2048, 48), screen));
        // Set to hide itself: all but a strip of two pixels below the screen.
        assert!(!mostly_on(rect(0, 1150, 2048, 48), screen));
        assert!(!mostly_on(rect(0, 1104, 0, 48), screen));
        assert!(mostly_on(
            rect(-1920, 1032, 1920, 48),
            rect(-1920, 0, 1920, 1080)
        ));
    }
}
