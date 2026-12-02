use std::time::Duration;

use enigo::{Button, Direction, Enigo, Mouse};
use image::{imageops, RgbaImage};

use super::settle::Frame;
use super::{Bounds, WindowInfo};
use crate::overlay::Clutter;

/// As a finger holds it: a press and release in the same instant can fall in one frame.
const CLICK_HOLD: Duration = Duration::from_millis(30);

/// Droppy's window lets the click through meanwhile, so a Droppy standing over the place never takes it.
pub fn press(input: &mut Enigo, button: Button) -> Result<(), String> {
    super::hooks::pass_clicks(true);
    let pressed = input
        .button(button, Direction::Press)
        .map_err(|error| error.to_string())
        .and_then(|()| {
            std::thread::sleep(CLICK_HOLD);
            input
                .button(button, Direction::Release)
                .map_err(|error| error.to_string())
        });
    super::hooks::pass_clicks(false);

    pressed
}

/// The whole screen: a menu may stick out of its window.
pub fn screen_clutter(around: &Bounds) -> Option<Clutter> {
    let (x, y) = around.center();
    let monitor = xcap::Monitor::from_point(x, y).ok()?;
    let origin = (monitor.x().ok()?, monitor.y().ok()?);
    let size = (monitor.width().ok()?, monitor.height().ok()?);
    let picture = on_grid(monitor.capture_image().ok()?, size);

    Some(Clutter::of(&picture, origin))
}

/// A new window of the same program in front of `asked` (a new document, a dialog) that the action opened, else
/// `asked`.
pub fn opened_over(asked: WindowInfo, front: WindowInfo, before: Option<&[i64]>) -> WindowInfo {
    let opened = front.handle != asked.handle
        && front.app == asked.app
        && !front.minimized
        && before.is_some_and(|before| !before.contains(&front.handle));

    if opened {
        front
    } else {
        asked
    }
}

/// By handle, by title or program in part, else the topmost one.
pub fn pick(windows: &[WindowInfo], which: Option<&str>) -> Result<WindowInfo, String> {
    let which = which.map(str::trim).filter(|which| !which.is_empty());

    let found = match which {
        None => windows.first(),
        Some(which) => {
            let lower = which.to_lowercase();

            windows
                .iter()
                .find(|window| which.parse::<i64>().ok() == Some(window.handle))
                .or_else(|| {
                    windows.iter().find(|window| {
                        window.title.to_lowercase().contains(&lower)
                            || window.app.to_lowercase().contains(&lower)
                    })
                })
        }
    };

    found.cloned().ok_or_else(|| {
        let open = windows
            .iter()
            .take(12)
            .map(|window| format!("\"{}\" ({})", window.title, window.app))
            .collect::<Vec<_>>()
            .join(", ");

        format!(
            "no window matches \"{}\"; open: {open}",
            which.unwrap_or("")
        )
    })
}

/// One pixel per desktop unit; also answers the top-left corner on the desktop.
pub fn capture(bounds: &Bounds) -> Result<Frame, String> {
    let (center_x, center_y) = bounds.center();
    let monitor =
        xcap::Monitor::from_point(center_x, center_y).map_err(|error| error.to_string())?;
    let (left, top) = (
        monitor.x().map_err(|error| error.to_string())?,
        monitor.y().map_err(|error| error.to_string())?,
    );
    let (width, height) = (
        monitor.width().map_err(|error| error.to_string())? as i32,
        monitor.height().map_err(|error| error.to_string())? as i32,
    );
    let x = (bounds.x - left).clamp(0, width - 1);
    let y = (bounds.y - top).clamp(0, height - 1);
    let w = bounds.width.min(width - x).max(1);
    let h = bounds.height.min(height - y).max(1);

    let picture = monitor
        .capture_region(x as u32, y as u32, w as u32, h as u32)
        .map_err(|error| error.to_string())?;

    Ok((on_grid(picture, (w as u32, h as u32)), (left + x, top + y)))
}

/// One pixel per desktop unit: a screen that draws more pixels than the desktop counts (Retina, two a side) is
/// pictured at the desktop's size, so a pixel of the picture is a place the mouse goes to.
pub fn on_grid(picture: RgbaImage, size: (u32, u32)) -> RgbaImage {
    let (width, height) = (size.0.max(1), size.1.max(1));

    if picture.width() <= width && picture.height() <= height {
        return picture;
    }

    imageops::resize(&picture, width, height, imageops::FilterType::Triangle)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn window(handle: i64, app: &str) -> WindowInfo {
        WindowInfo {
            handle,
            title: format!("window {handle}"),
            app: app.into(),
            minimized: false,
            bounds: Bounds::default(),
        }
    }

    #[test]
    fn a_new_window_of_the_same_program_in_front_is_followed() {
        let asked = window(1, "TextEdit");

        assert_eq!(
            opened_over(asked.clone(), window(2, "TextEdit"), Some(&[1])).handle,
            2
        );
        // It was there before the action: the action did not open it.
        assert_eq!(
            opened_over(asked.clone(), window(2, "TextEdit"), Some(&[1, 2])).handle,
            1
        );
        // Another program's window came forward on its own.
        assert_eq!(
            opened_over(asked.clone(), window(3, "Mail"), Some(&[1])).handle,
            1
        );
        assert_eq!(opened_over(asked, window(2, "TextEdit"), None).handle, 1);
    }
}
