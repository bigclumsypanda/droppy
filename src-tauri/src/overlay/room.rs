//! Droppy steps aside only when the launcher's bar would cover it: the shortest way out within the screen, travelled
//! round the bar; it goes back once it has answered.

use std::sync::atomic::Ordering;

use tauri::{AppHandle, Manager, PhysicalPosition};

use super::{hit, show_droppy, Hold, Overlay, Rect, DROPPY};

/// Physical pixels at a scale of one.
const MARGIN: f64 = 16.0;

/// `None` when the bar does not cover `body`, or nowhere is clear.
pub fn clear_of(
    body: Rect,
    window: Rect,
    bar: Rect,
    area: Rect,
    margin: i32,
) -> Option<(i32, i32)> {
    let keep = bar.inflate(margin);

    if body.overlap(keep) == 0 {
        return None;
    }

    let shifts = [
        (0, keep.y - body.bottom()),
        (0, keep.bottom() - body.y),
        (keep.x - body.right(), 0),
        (keep.right() - body.x, 0),
    ];

    shifts
        .into_iter()
        .filter_map(|(dx, dy)| {
            let moved =
                Rect::new(window.x + dx, window.y + dy, window.width, window.height).inside(area);
            let (ox, oy) = (moved.x - window.x, moved.y - window.y);
            let body = Rect::new(body.x + ox, body.y + oy, body.width, body.height);

            (body.overlap(keep) == 0).then_some((
                (moved.x, moved.y),
                i64::from(ox).pow(2) + i64::from(oy).pow(2),
            ))
        })
        .min_by_key(|&(_, travel)| travel)
        .map(|(corner, _)| corner)
}

/// Physical pixels. Pinned, Droppy stays where the user put it.
pub fn make_room(app: &AppHandle, bar: Rect) {
    let overlay = app.state::<Overlay>();

    overlay.held.fetch_or(Hold::Answer.bit(), Ordering::Relaxed);
    show_droppy(app, true);

    let Some(droppy) = app.get_webview_window(DROPPY) else {
        return;
    };

    if overlay.pinned() {
        return;
    }

    let (Ok(corner), Ok(size), Ok(scale)) = (
        droppy.outer_position(),
        droppy.outer_size(),
        droppy.scale_factor(),
    ) else {
        return;
    };
    let window = Rect::new(corner.x, corner.y, size.width as i32, size.height as i32);
    // Only Droppy itself counts, not its window's empty corners; before its page said where it is, the window.
    let body =
        hit::on_desktop(&hit::seen_shapes(app), (corner.x, corner.y), scale).unwrap_or(window);
    let centre = bar.center();
    let Ok(Some(monitor)) = app.monitor_from_point(f64::from(centre.0), f64::from(centre.1)) else {
        return;
    };
    let work = monitor.work_area();
    let area = Rect::new(
        work.position.x,
        work.position.y,
        work.size.width as i32,
        work.size.height as i32,
    );

    let Some(to) = clear_of(body, window, bar, area, (MARGIN * scale) as i32) else {
        return;
    };

    if let Ok(mut from) = overlay.stepped_from.lock() {
        if from.is_none() {
            *from = Some(PhysicalPosition::new(corner.x, corner.y));
        }
    }

    overlay.mover.go(
        (corner.x, corner.y),
        to,
        (window.width, window.height),
        Some(bar),
    );
}

#[cfg(test)]
mod tests {
    use super::*;

    const AREA: Rect = Rect {
        x: 0,
        y: 0,
        width: 1920,
        height: 1040,
    };
    const BAR: Rect = Rect {
        x: 600,
        y: 250,
        width: 720,
        height: 176,
    };

    #[test]
    fn stays_where_it_is_when_the_bar_does_not_cover_it() {
        let window = Rect::new(1500, 800, 300, 210);
        let body = Rect::new(1650, 880, 112, 112);

        assert_eq!(clear_of(body, window, BAR, AREA, 16), None);
    }

    #[test]
    fn steps_out_from_under_the_bar_the_shortest_way() {
        // The body's top is 20 pixels under the bar's top edge, near its right end: right is the shortest way out.
        let window = Rect::new(1100, 200, 300, 210);
        let body = Rect::new(1250, 270, 112, 112);
        let to = clear_of(body, window, BAR, AREA, 16).unwrap();

        assert_eq!(to, (1100 + (1320 + 16 - 1250), 200));
    }

    #[test]
    fn takes_another_way_when_the_short_one_leaves_the_screen() {
        let bar = Rect::new(0, 0, 1920, 300);
        let window = Rect::new(800, 50, 300, 210);
        let body = Rect::new(950, 130, 112, 112);
        let to = clear_of(body, window, bar, AREA, 16).unwrap();

        // Up is off the screen, sideways the bar is as wide as it: down, under the bar.
        assert_eq!(to, (800, 50 + (316 - 130)));
    }
}
