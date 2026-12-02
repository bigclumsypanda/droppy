//! Through the Accessibility API. Maximized means its frame over the screen's work area, as a double click on the
//! title bar zooms it: macOS has no maximized state, and the green button's full screen would move the window onto a
//! Space of its own. A window in full screen leaves it first. Moving and sizing never bring it forward.

use std::collections::HashMap;
use std::ffi::c_void;
use std::ptr::NonNull;
use std::sync::Mutex;
use std::time::Duration;

use objc2::MainThreadMarker;
use objc2_app_kit::NSScreen;
use objc2_application_services::{AXValue, AXValueType};
use objc2_core_foundation::{CFBoolean, CGPoint, CGSize};

use super::ax::{self, Element};
use super::{cf, layouts, list};
use crate::desktop::screens::{self, Screen};
use crate::desktop::{Arrange, Bounds};

/// macOS's animation out of the Dock or out of full screen, before the window is placed.
const UNFOLD_PAUSE: Duration = Duration::from_millis(700);
/// Programs that size in steps (Terminal, by its character grid) stop a little short.
const MAXIMIZED_SHARE: f64 = 0.95;

const DOCK_TRIES: usize = 20;
const DOCK_TRY: Duration = Duration::from_millis(75);

/// So restore puts a maximized window back.
static BEFORE: Mutex<Option<HashMap<i64, Bounds>>> = Mutex::new(None);

pub fn arrange(handle: i64, how: Arrange) -> Result<(), String> {
    let window = element(handle)?;

    match how {
        // The hands bring windows forward themselves (`Platform::focus`).
        Arrange::Front => Ok(()),
        Arrange::Minimize => {
            leave_full_screen(&window);

            if !set_flag(&window, "AXMinimized", true) {
                return Err("macOS did not let that window go to the Dock".into());
            }

            // Read before the Dock's animation ends, the window would still be listed on the screen, half its size.
            settle_on_screen(handle, false);

            Ok(())
        }
        Arrange::Maximize => {
            let frame = unfold(&window)?;
            let work = work_of(frame).ok_or("the screen of that window is unknown")?;

            remember(handle, frame);
            place(&window, work)
        }
        Arrange::Restore => {
            restore(handle, &window)?;
            settle_on_screen(handle, true);

            Ok(())
        }
        Arrange::Close => close(&window),
        Arrange::Place(frame) => {
            unfold(&window)?;
            forget(handle);
            place(&window, frame)
        }
    }
}

pub fn maximized(handle: i64) -> Option<bool> {
    let window = list::find(handle)?;

    if let Some(full) = ax::window(window.pid, &window.bounds, &window.title)
        .and_then(|element| ax::attribute(&element, "AXFullScreen"))
        .as_deref()
        .and_then(cf::boolean)
        .filter(|full| *full)
    {
        return Some(full);
    }

    let work = work_of(window.bounds)?;

    Some(covers(window.bounds, work))
}

/// In the desktop's points, without the menu bar and the Dock.
pub fn screens() -> Vec<Screen> {
    let listed = screens::all();
    let works = work_areas().unwrap_or_default();

    listed
        .into_iter()
        .map(|screen| Screen {
            work: works
                .iter()
                .find(|(bounds, _)| near(bounds, &screen.bounds))
                .map_or(screen.bounds, |(_, work)| *work),
            ..screen
        })
        .collect()
}

/// AppKit's origin is the main screen's bottom-left corner with y up; the desktop's is its top-left with y down.
fn work_areas() -> Option<Vec<(Bounds, Bounds)>> {
    layouts::on_main(|| {
        let Some(main) = MainThreadMarker::new() else {
            return Vec::new();
        };
        let screens = NSScreen::screens(main);
        // The desktop's 0, 0 is the top-left corner of the first screen (the one with the menu bar).
        let Some(height) = screens.iter().next().map(|first| first.frame().size.height) else {
            return Vec::new();
        };
        let flip = |rect: objc2_foundation::NSRect| Bounds {
            x: rect.origin.x.round() as i32,
            y: (height - rect.origin.y - rect.size.height).round() as i32,
            width: rect.size.width.round() as i32,
            height: rect.size.height.round() as i32,
        };

        screens
            .iter()
            .map(|screen| (flip(screen.frame()), flip(screen.visibleFrame())))
            .collect()
    })
}

fn work_of(bounds: Bounds) -> Option<Bounds> {
    let screens = screens();
    let number = screens::number_of(&screens, &bounds)?;

    screens.get(number - 1).map(|screen| screen.work)
}

fn element(handle: i64) -> Result<Element, String> {
    if !ax::trusted(false) {
        ax::trusted(true);

        return Err("Droppy may not move other programs' windows yet: let it in System Settings → Privacy & Security → Accessibility, then try again".into());
    }

    let window = list::find(handle).ok_or("that window is gone; list the windows again")?;

    ax::window(window.pid, &window.bounds, &window.title)
        .ok_or_else(|| format!("{} does not let its window be moved", window.app))
}

fn settle_on_screen(handle: i64, shown: bool) {
    for _ in 0..DOCK_TRIES {
        if list::is_on_screen(handle) == shown {
            return;
        }

        std::thread::sleep(DOCK_TRY);
    }
}

fn unfold(window: &Element) -> Result<Bounds, String> {
    let mut waited = false;

    if flag(window, "AXMinimized") == Some(true) {
        set_flag(window, "AXMinimized", false);
        waited = true;
    }

    if leave_full_screen(window) {
        waited = true;
    }

    if waited {
        std::thread::sleep(UNFOLD_PAUSE);
    }

    ax::frame(window).ok_or_else(|| "that window does not tell where it is".into())
}

fn leave_full_screen(window: &Element) -> bool {
    if flag(window, "AXFullScreen") != Some(true) {
        return false;
    }

    set_flag(window, "AXFullScreen", false);
    std::thread::sleep(UNFOLD_PAUSE);

    true
}

fn restore(handle: i64, window: &Element) -> Result<(), String> {
    let minimized = flag(window, "AXMinimized") == Some(true);
    let full = flag(window, "AXFullScreen") == Some(true);

    if minimized || full {
        unfold(window)?;

        return Ok(());
    }

    match forget(handle) {
        Some(before) => place(window, before),
        None => Ok(()),
    }
}

fn close(window: &Element) -> Result<(), String> {
    let pressed = ax::attribute(window, "AXCloseButton")
        .as_deref()
        .and_then(ax::element_of)
        .is_some_and(|button| ax::perform(&button, "AXPress"));

    pressed
        .then_some(())
        .ok_or_else(|| "that window has no close button macOS could press".into())
}

/// Place, size, then place again: a window grown near a screen's edge is pushed back by the system, and one moved
/// onto another screen may be resized on the way.
fn place(window: &Element, frame: Bounds) -> Result<(), String> {
    let position = CGPoint::new(f64::from(frame.x), f64::from(frame.y));
    let size = CGSize::new(f64::from(frame.width), f64::from(frame.height));

    if !ax::settable(window, "AXPosition") && !ax::settable(window, "AXSize") {
        return Err("that window cannot be moved or sized".into());
    }

    let moved = set_point(window, position);
    let sized = set_size(window, size);
    let _ = set_point(window, position);

    if moved || sized {
        Ok(())
    } else {
        Err("macOS did not let the window move".into())
    }
}

fn flag(window: &Element, attribute: &'static str) -> Option<bool> {
    ax::attribute(window, attribute)
        .as_deref()
        .and_then(cf::boolean)
}

fn set_flag(window: &Element, attribute: &'static str, on: bool) -> bool {
    ax::set(window, attribute, CFBoolean::new(on))
}

fn set_point(window: &Element, mut point: CGPoint) -> bool {
    // SAFETY: the pointer is to a live CGPoint, the type named.
    let value = unsafe {
        AXValue::new(
            AXValueType::CGPoint,
            NonNull::from(&mut point).cast::<c_void>(),
        )
    };

    value.is_some_and(|value| ax::set(window, "AXPosition", &value))
}

fn set_size(window: &Element, mut size: CGSize) -> bool {
    // SAFETY: the pointer is to a live CGSize, the type named.
    let value = unsafe {
        AXValue::new(
            AXValueType::CGSize,
            NonNull::from(&mut size).cast::<c_void>(),
        )
    };

    value.is_some_and(|value| ax::set(window, "AXSize", &value))
}

fn remember(handle: i64, frame: Bounds) {
    if let Ok(mut before) = BEFORE.lock() {
        // Maximized twice, the first place is the one to go back to.
        before
            .get_or_insert_with(HashMap::new)
            .entry(handle)
            .or_insert(frame);
    }
}

fn forget(handle: i64) -> Option<Bounds> {
    BEFORE
        .lock()
        .ok()
        .and_then(|mut before| before.as_mut()?.remove(&handle))
}

/// AppKit and the window server round apart.
fn near(first: &Bounds, second: &Bounds) -> bool {
    (first.x - second.x).abs() <= 1
        && (first.y - second.y).abs() <= 1
        && (first.width - second.width).abs() <= 1
        && (first.height - second.height).abs() <= 1
}

fn covers(window: Bounds, work: Bounds) -> bool {
    let width = (window.x + window.width).min(work.x + work.width) - window.x.max(work.x);
    let height = (window.y + window.height).min(work.y + work.height) - window.y.max(work.y);
    let shared = f64::from(width.max(0)) * f64::from(height.max(0));
    let whole = f64::from(work.width.max(0)) * f64::from(work.height.max(0));

    whole > 0.0 && shared >= whole * MAXIMIZED_SHARE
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
    fn a_window_over_the_work_area_is_maximized() {
        let work = rect(0, 25, 1512, 870);

        assert!(covers(rect(0, 25, 1512, 870), work));
        // Terminal stops short of the edge, on its character grid.
        assert!(covers(rect(0, 25, 1505, 862), work));
        assert!(!covers(rect(0, 25, 756, 870), work));
        assert!(!covers(rect(1512, 25, 1512, 870), work));
    }

    #[test]
    fn rounding_apart_is_the_same_screen() {
        assert!(near(&rect(0, 0, 1512, 982), &rect(0, 0, 1512, 982)));
        assert!(near(&rect(-1, 0, 1513, 982), &rect(0, 0, 1512, 982)));
        assert!(!near(&rect(1512, 0, 1920, 1080), &rect(0, 0, 1512, 982)));
    }
}
