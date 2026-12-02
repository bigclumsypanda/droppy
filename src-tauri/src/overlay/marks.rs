//! In the glow page's CSS pixels. Marks stay while the user looks (the glow stays with them after the turn); no
//! marks, or the agent's next action on the screen, wipes them.

use std::sync::atomic::{AtomicU64, Ordering};
use std::sync::Mutex;
use std::time::{Duration, Instant};

use tauri::{AppHandle, Emitter, Manager};

use super::{light_glow, Overlay, GLOW};
use crate::desktop::sketch::Mark;

const AT_LEAST: Duration = Duration::from_secs(6);
/// After the user last moved the mouse: until then they are still looking.
const AFTER_MOVE: Duration = Duration::from_secs(5);
/// Marks the mouse never moved over go after this long all the same.
const AT_MOST: Duration = Duration::from_secs(120);
/// Physical pixels.
const MOVED_PX: f64 = 4.0;
const CHECK_EVERY: Duration = Duration::from_millis(100);

#[derive(Default)]
pub(super) struct Kept {
    showing: Mutex<Option<Showing>>,
    /// The watch over older marks gives way to a newer drawing.
    drawn: AtomicU64,
}

struct Showing {
    number: u64,
    at: Instant,
    pointer: Option<(f64, f64)>,
    moved: Option<Instant>,
}

fn gone(since_drawn: Duration, since_moved: Option<Duration>) -> bool {
    since_drawn >= AT_MOST
        || since_moved.is_some_and(|moved| since_drawn >= AT_LEAST && moved >= AFTER_MOVE)
}

/// Unless the agent takes the screen again (the glow stays for it then).
pub fn wait_gone(app: &AppHandle) {
    let overlay = app.state::<Overlay>();

    while overlay
        .marks
        .showing
        .lock()
        .is_ok_and(|showing| showing.is_some())
        && !overlay.controlling()
    {
        std::thread::sleep(CHECK_EVERY);
    }
}

/// An empty list wipes them.
pub fn draw(app: &AppHandle, marks: Vec<Mark>) {
    let Some(first) = marks.first() else {
        if let Ok(mut showing) = app.state::<Overlay>().marks.showing.lock() {
            *showing = None;
        }

        let _ = app.emit_to(GLOW, "overlay:marks", Vec::<serde_json::Value>::new());

        return;
    };

    if let Ok(mut session) = app.state::<Overlay>().session.lock() {
        if let Some(session) = session.as_mut() {
            session.marked = true;
        }
    }

    light_glow(app, Some(first.shape.anchor()));

    let Some(glow) = app.get_webview_window(GLOW) else {
        return;
    };
    let (Ok(origin), Ok(scale)) = (glow.outer_position(), glow.scale_factor()) else {
        return;
    };
    let placed: Vec<serde_json::Value> = marks
        .iter()
        .map(|mark| {
            let mut shape = mark.shape.placed((origin.x, origin.y), scale);

            if let Some(object) = shape.as_object_mut() {
                object.insert(
                    "color".into(),
                    serde_json::to_value(mark.color).unwrap_or_default(),
                );
            }

            shape
        })
        .collect();

    let _ = app.emit_to(GLOW, "overlay:marks", placed);
    keep(app);
}

fn keep(app: &AppHandle) {
    let kept = &app.state::<Overlay>().marks;
    let number = kept.drawn.fetch_add(1, Ordering::Relaxed) + 1;
    let pointer = app.cursor_position().ok().map(|at| (at.x, at.y));

    if let Ok(mut showing) = kept.showing.lock() {
        *showing = Some(Showing {
            number,
            at: Instant::now(),
            pointer,
            moved: None,
        });
    }

    let handle = app.clone();

    std::thread::spawn(move || loop {
        std::thread::sleep(CHECK_EVERY);
        let now = handle.cursor_position().ok().map(|at| (at.x, at.y));
        let kept = &handle.state::<Overlay>().marks;
        let Ok(mut showing) = kept.showing.lock() else {
            return;
        };
        let Some(marks) = showing.as_mut().filter(|marks| marks.number == number) else {
            return;
        };

        if marks.moved.is_none() {
            let moved = match (marks.pointer, now) {
                (Some(from), Some(to)) => (to.0 - from.0).hypot(to.1 - from.1) > MOVED_PX,
                (None, to) => {
                    marks.pointer = to;
                    false
                }
                (Some(_), None) => false,
            };

            if moved {
                marks.moved = Some(Instant::now());
            }
        }

        if gone(marks.at.elapsed(), marks.moved.map(|moved| moved.elapsed())) {
            *showing = None;
            drop(showing);
            let _ = handle.emit_to(GLOW, "overlay:marks", Vec::<serde_json::Value>::new());

            return;
        }
    });
}

/// Physical pixels, for a moment.
pub fn highlight(app: &AppHandle, (x, y, width, height): (i32, i32, i32, i32)) {
    if let Ok(mut session) = app.state::<Overlay>().session.lock() {
        if let Some(session) = session.as_mut() {
            session.pointed = true;
        }
    }

    light_glow(app, Some((x + width / 2, y + height / 2)));

    let Some(glow) = app.get_webview_window(GLOW) else {
        return;
    };
    let (Ok(origin), Ok(scale)) = (glow.outer_position(), glow.scale_factor()) else {
        return;
    };

    // The glow page draws in its own CSS pixels, from its own corner.
    let place = serde_json::json!({
        "x": f64::from(x - origin.x) / scale,
        "y": f64::from(y - origin.y) / scale,
        "width": f64::from(width) / scale,
        "height": f64::from(height) / scale,
    });

    let _ = app.emit_to(GLOW, "overlay:highlight", place);
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn marks_stay_until_the_user_moved_the_mouse_and_then_a_few_seconds_more() {
        let seconds = Duration::from_secs;

        // Nobody moved the mouse: they stay while Droppy explains.
        assert!(!gone(seconds(30), None));
        // Moved at once: they still stay their least.
        assert!(!gone(seconds(5), Some(seconds(5))));
        assert!(gone(seconds(6), Some(seconds(6))));
        // Moved later: five seconds after it.
        assert!(!gone(seconds(20), Some(seconds(4))));
        assert!(gone(seconds(20), Some(seconds(5))));
        // Never moved over, they go in the end.
        assert!(gone(seconds(120), None));
    }
}
