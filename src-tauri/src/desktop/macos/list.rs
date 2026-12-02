//! Front to back, in points of the whole desktop (the main screen's top-left corner is 0, 0), the unit the mouse and
//! the screen pictures use too.

use objc2_core_foundation::{CFArray, CFRetained, CFString};
use objc2_core_graphics::{
    kCGWindowBounds, kCGWindowLayer, kCGWindowName, kCGWindowNumber, kCGWindowOwnerName,
    kCGWindowOwnerPID, CGWindowListCopyWindowInfo, CGWindowListOption,
};

use objc2_app_kit::{NSApplicationActivationPolicy, NSRunningApplication, NSWorkspace};

use super::cf::{self, Info};
use crate::desktop::{Bounds, WindowInfo};

/// A window off the screen smaller than this on a side is a program's helper, not one the user works in.
const AWAY_SIDE: i32 = 120;

#[derive(Debug, Clone)]
pub struct Listed {
    pub handle: i64,
    pub pid: i32,
    /// 0 for ordinary windows; menus, the Dock and the menu bar stand on higher ones.
    pub layer: i64,
    pub title: String,
    pub app: String,
    pub bounds: Bounds,
}

/// Droppy's own left out.
pub fn on_screen() -> Vec<Listed> {
    list(
        CGWindowListOption::OptionOnScreenOnly | CGWindowListOption::ExcludeDesktopElements,
        0,
    )
}

/// On the screen or not.
pub fn find(handle: i64) -> Option<Listed> {
    let number = u32::try_from(handle).ok()?;
    let found = |windows: Vec<Listed>| windows.into_iter().find(|window| window.handle == handle);

    // Asked for one window, the window server sometimes answers with none for one on another desktop that its whole
    // list still holds.
    found(list(CGWindowListOption::OptionIncludingWindow, number)).or_else(|| {
        found(list(
            CGWindowListOption::OptionAll | CGWindowListOption::ExcludeDesktopElements,
            0,
        ))
    })
}

/// Then those off the screen now (minimized, hidden, on another desktop or a full-screen Space), told as minimized:
/// bringing one forward shows it.
pub fn windows() -> Vec<WindowInfo> {
    let shown: Vec<WindowInfo> = main_ones(
        on_screen()
            .into_iter()
            .filter(|window| ordinary(window, 1))
            .collect(),
    )
    .into_iter()
    .map(|window| info(window, false))
    .collect();
    let programs = programs();
    let away = list(
        CGWindowListOption::OptionAll | CGWindowListOption::ExcludeDesktopElements,
        0,
    )
    .into_iter()
    // Programs keep many windows they never show: only a titled window of a program with a Dock icon counts.
    .filter(|window| {
        ordinary(window, AWAY_SIDE)
            && !window.title.is_empty()
            && programs.contains(&window.pid)
            && !shown.iter().any(|shown| shown.handle == window.handle)
    })
    .collect::<Vec<_>>();
    let away = main_ones(away)
        .into_iter()
        // A program's window of the same title already on the screen is the one the user works in.
        .filter(|window| {
            !shown
                .iter()
                .any(|shown| shown.app == window.app && shown.title == window.title)
        })
        .map(|window| info(window, true))
        .collect::<Vec<_>>();

    shown.into_iter().chain(away).collect()
}

/// Of several windows of one program under one title, or untitled beside a bigger one (a full-screen program keeps
/// its toolbar as a window of its own), the biggest; the order kept.
fn main_ones(windows: Vec<Listed>) -> Vec<Listed> {
    let area = |window: &Listed| i64::from(window.bounds.width) * i64::from(window.bounds.height);

    windows
        .iter()
        .filter(|window| {
            !windows.iter().any(|other| {
                other.handle != window.handle
                    && other.pid == window.pid
                    && (other.title == window.title || window.title.is_empty())
                    && (area(other) > area(window)
                        || (area(other) == area(window) && other.handle < window.handle))
            })
        })
        .cloned()
        .collect()
}

pub fn is_on_screen(handle: i64) -> bool {
    on_screen().iter().any(|window| window.handle == handle)
}

/// Not a menu, the Dock or the menu bar.
fn ordinary(window: &Listed, side: i32) -> bool {
    window.layer == 0 && window.bounds.width > side && window.bounds.height > side
}

fn info(window: Listed, minimized: bool) -> WindowInfo {
    WindowInfo {
        handle: window.handle,
        title: window.title,
        app: window.app,
        minimized,
        bounds: window.bounds,
    }
}

/// An ordinary activation policy.
fn programs() -> Vec<i32> {
    NSWorkspace::sharedWorkspace()
        .runningApplications()
        .iter()
        .filter(|program| program.activationPolicy() == NSApplicationActivationPolicy::Regular)
        .map(|program| program.processIdentifier())
        .collect()
}

pub fn popups(owner: i64) -> Vec<Bounds> {
    let Some(owner) = find(owner) else {
        return Vec::new();
    };

    on_screen()
        .into_iter()
        .filter(|window| window.pid == owner.pid && window.layer > 0 && !window.bounds.is_empty())
        .map(|window| window.bounds)
        .collect()
}

pub fn at(point: (i32, i32)) -> Option<i64> {
    let probe = Bounds {
        x: point.0,
        y: point.1,
        width: 1,
        height: 1,
    };

    on_screen()
        .into_iter()
        .find(|window| window.layer == 0 && window.bounds.intersects(&probe))
        .map(|window| window.handle)
}

pub fn front_of(pid: i32) -> Option<i64> {
    on_screen()
        .into_iter()
        .find(|window| window.layer == 0 && window.pid == pid)
        .map(|window| window.handle)
}

fn list(option: CGWindowListOption, relative_to: u32) -> Vec<Listed> {
    let Some(array) = CGWindowListCopyWindowInfo(option, relative_to) else {
        return Vec::new();
    };
    // SAFETY: the window server's list holds dictionaries with string keys.
    let array: CFRetained<CFArray<Info>> = unsafe { CFRetained::cast_unchecked(array) };
    let own = std::process::id() as i32;

    array
        .into_iter()
        .filter_map(|info| listed(&info))
        .filter(|window| window.pid != own)
        .collect()
}

/// With the program file's name when the system shows a translated one ("Rechner (Calculator)"), so either
/// finds its windows.
fn with_own_name(shown: String, pid: i32) -> String {
    let own = NSRunningApplication::runningApplicationWithProcessIdentifier(pid)
        .and_then(|program| program.executableURL())
        .and_then(|file| file.lastPathComponent())
        .map(|name| name.to_string())
        .filter(|name| !name.is_empty() && !name.eq_ignore_ascii_case(&shown));

    match own {
        Some(own) => format!("{shown} ({own})"),
        None => shown,
    }
}

fn listed(info: &Info) -> Option<Listed> {
    // SAFETY: statics the window server defines.
    let key = |key: &'static CFString| key;
    let (origin, size) = cf::rect_of(info, key(unsafe { kCGWindowBounds }))?;
    let pid = cf::number_of(info, key(unsafe { kCGWindowOwnerPID }))? as i32;

    Some(Listed {
        handle: cf::number_of(info, key(unsafe { kCGWindowNumber }))? as i64,
        pid,
        layer: cf::number_of(info, key(unsafe { kCGWindowLayer })).unwrap_or(0.0) as i64,
        // Without the Screen Recording permission the window server keeps other programs' titles back.
        title: cf::text_of(info, key(unsafe { kCGWindowName })).unwrap_or_default(),
        app: cf::text_of(info, key(unsafe { kCGWindowOwnerName }))
            .map(|name| with_own_name(name, pid))
            .unwrap_or_default(),
        bounds: Bounds {
            x: origin.x.round() as i32,
            y: origin.y.round() as i32,
            width: size.width.round() as i32,
            height: size.height.round() as i32,
        },
    })
}

#[cfg(test)]
mod tests {
    use super::{main_ones, Listed};
    use crate::desktop::Bounds;

    fn window(handle: i64, pid: i32, title: &str, width: i32, height: i32) -> Listed {
        Listed {
            handle,
            pid,
            layer: 0,
            title: title.into(),
            app: "Safari".into(),
            bounds: Bounds {
                x: 0,
                y: 0,
                width,
                height,
            },
        }
    }

    #[test]
    fn a_full_screen_toolbar_gives_way_to_its_page() {
        let kept = main_ones(vec![
            window(498, 7, "", 1440, 52),
            window(497, 7, "Wikipedia", 1440, 52),
            window(471, 7, "Wikipedia", 1440, 900),
            window(300, 7, "Other tab", 900, 700),
            window(12, 9, "Wikipedia", 800, 600),
        ]);
        let handles: Vec<i64> = kept.iter().map(|window| window.handle).collect();

        assert_eq!(handles, vec![471, 300, 12]);
    }
}
