//! At least half of Droppy's body stays on a screen whatever moved it; only the body counts, so the room above it may
//! go past the top. A watch looks once a second while it is shown and still.

use std::sync::atomic::Ordering;
use std::time::Duration;

use tauri::{AppHandle, Manager, PhysicalPosition, PhysicalRect, WebviewWindow};

use super::{hit, Overlay, Rect, DROPPY, DROPPY_SIZE};

const WATCH_EVERY: Duration = Duration::from_secs(1);
/// From the work area's right and bottom edges (logical pixels).
const CORNER_GAP: (f64, f64) = (24.0, 16.0);

/// Moved the least so that at least half of the body is on a screen.
pub(super) fn fit(app: &AppHandle, droppy: &WebviewWindow, corner: (i32, i32)) -> (i32, i32) {
    let (Ok(size), Ok(scale)) = (droppy.outer_size(), droppy.scale_factor()) else {
        return corner;
    };
    let window = Rect::new(corner.0, corner.1, size.width as i32, size.height as i32);
    let body = hit::on_desktop(&hit::seen_shapes(app), corner, scale).unwrap_or(window);
    let areas: Vec<Rect> = app
        .available_monitors()
        .unwrap_or_default()
        .iter()
        .map(|monitor| area(monitor.work_area()))
        .collect();

    match nearest(&areas, body.center()) {
        Some(area) => {
            let moved = half_inside(area, body);

            (corner.0 + moved.0 - body.x, corner.1 + moved.1 - body.y)
        }
        None => corner,
    }
}

pub(super) fn keep_on_screen(app: &AppHandle, droppy: &WebviewWindow) {
    let Ok(place) = droppy.outer_position() else {
        return;
    };
    let fitted = fit(app, droppy, (place.x, place.y));

    if fitted != (place.x, place.y) {
        let _ = droppy.set_position(PhysicalPosition::new(fitted.0, fitted.1));
    }
}

/// The bottom-right corner of the main screen's work area.
pub(super) fn park_droppy(app: &AppHandle, droppy: &WebviewWindow) {
    let Ok(Some(monitor)) = app.primary_monitor() else {
        return;
    };
    let work = monitor.work_area();
    let scale = monitor.scale_factor() * app.state::<Overlay>().scale();
    let width = (DROPPY_SIZE.0 * scale) as i32;
    let height = (DROPPY_SIZE.1 * scale) as i32;

    let _ = droppy.set_position(PhysicalPosition::new(
        work.position.x + work.size.width as i32 - width - (CORNER_GAP.0 * scale) as i32,
        work.position.y + work.size.height as i32 - height - (CORNER_GAP.1 * scale) as i32,
    ));
}

/// Any trip or place to go back to is forgotten.
pub fn reset(app: &AppHandle) {
    let Some(droppy) = app.get_webview_window(DROPPY) else {
        return;
    };
    let overlay = app.state::<Overlay>();

    overlay.mover.stop();

    for home in [&overlay.stepped_from, &overlay.handed_from] {
        if let Ok(mut home) = home.lock() {
            *home = None;
        }
    }

    if let Ok(mut session) = overlay.session.lock() {
        if let Some(session) = session.as_mut() {
            session.droppy_at = None;
        }
    }

    park_droppy(app, &droppy);
}

pub(super) fn watch(app: &AppHandle) {
    let handle = app.clone();

    std::thread::spawn(move || {
        let buttons = crate::system::buttons::current();

        loop {
            std::thread::sleep(WATCH_EVERY);

            let overlay = handle.state::<Overlay>();

            // Travelling or dragged, it is where the trip or the hand has it for now.
            if !overlay.shown.load(Ordering::Relaxed)
                || overlay.mover.goal().is_some()
                || buttons.any_down()
            {
                continue;
            }

            if let Some(droppy) = handle.get_webview_window(DROPPY) {
                keep_on_screen(&handle, &droppy);
            }
        }
    });
}

fn area(rect: &PhysicalRect<i32, u32>) -> Rect {
    Rect::new(
        rect.position.x,
        rect.position.y,
        rect.size.width as i32,
        rect.size.height as i32,
    )
}

fn nearest(areas: &[Rect], point: (i32, i32)) -> Option<Rect> {
    areas
        .iter()
        .copied()
        .min_by_key(|area| distance(*area, point))
}

/// Squared; 0 inside.
fn distance(area: Rect, point: (i32, i32)) -> i64 {
    let dx = i64::from((area.x - point.0).max(point.0 - area.right()).max(0));
    let dy = i64::from((area.y - point.1).max(point.1 - area.bottom()).max(0));

    dx * dx + dy * dy
}

fn half_inside(area: Rect, body: Rect) -> (i32, i32) {
    let (half_w, half_h) = (body.width / 2, body.height / 2);

    (
        body.x
            .max(area.x - half_w)
            .min(area.right() - body.width + half_w),
        body.y
            .max(area.y - half_h)
            .min(area.bottom() - body.height + half_h),
    )
}

#[cfg(test)]
mod tests {
    use super::{half_inside, nearest, Rect};

    const SCREEN: Rect = Rect {
        x: 0,
        y: 0,
        width: 1920,
        height: 1040,
    };

    #[test]
    fn a_body_may_go_half_past_an_edge_and_no_further() {
        let body = |x, y| Rect::new(x, y, 200, 160);

        assert_eq!(half_inside(SCREEN, body(500, 400)), (500, 400));
        assert_eq!(half_inside(SCREEN, body(-60, 400)), (-60, 400));
        assert_eq!(half_inside(SCREEN, body(-900, 400)), (-100, 400));
        assert_eq!(half_inside(SCREEN, body(1900, 1200)), (1820, 960));
        assert_eq!(half_inside(SCREEN, body(300, -500)), (300, -80));
    }

    #[test]
    fn a_body_off_every_screen_goes_to_the_nearest_one() {
        let right = Rect::new(1920, 0, 2560, 1400);

        assert_eq!(nearest(&[SCREEN, right], (5000, 300)), Some(right));
        assert_eq!(nearest(&[SCREEN, right], (-400, 300)), Some(SCREEN));
        assert_eq!(nearest(&[SCREEN, right], (2000, 300)), Some(right));
        assert_eq!(nearest(&[], (0, 0)), None);
    }
}
