//! While a mouse button is held the window keeps what it was (a drag goes on); while the agent's hand presses it lets
//! everything through, so it never takes the agent's click.

use std::sync::atomic::Ordering;

use serde::Deserialize;
use tauri::{AppHandle, Manager, WebviewWindow};

use super::{Overlay, Rect, DROPPY};

/// `round`: an ellipse inside the box.
#[derive(Debug, Clone, Copy, PartialEq, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct Shape {
    pub x: f64,
    pub y: f64,
    pub width: f64,
    pub height: f64,
    pub round: bool,
}

impl Shape {
    fn contains(&self, (x, y): (f64, f64)) -> bool {
        if self.width <= 0.0 || self.height <= 0.0 {
            return false;
        }

        if !self.round {
            return x >= self.x
                && x <= self.x + self.width
                && y >= self.y
                && y <= self.y + self.height;
        }

        let across = (x - (self.x + self.width / 2.0)) / (self.width / 2.0);
        let down = (y - (self.y + self.height / 2.0)) / (self.height / 2.0);

        across * across + down * down <= 1.0
    }
}

pub fn over(shapes: &[Shape], at: (f64, f64)) -> bool {
    shapes.iter().any(|shape| shape.contains(at))
}

/// `None` keeps it as it is (a button is held).
pub fn wanted(
    shapes: &[Shape],
    at: (f64, f64),
    agent_pressing: bool,
    button_down: bool,
) -> Option<bool> {
    if agent_pressing {
        return Some(true);
    }

    if button_down {
        return None;
    }

    // Before the page told where Droppy is, the whole window takes the mouse, as it always did.
    Some(!shapes.is_empty() && !over(shapes, at))
}

/// Physical pixels.
pub fn on_desktop(shapes: &[Shape], corner: (i32, i32), scale: f64) -> Option<Rect> {
    let left = shapes.iter().map(|shape| shape.x).reduce(f64::min)?;
    let top = shapes.iter().map(|shape| shape.y).reduce(f64::min)?;
    let right = shapes
        .iter()
        .map(|shape| shape.x + shape.width)
        .reduce(f64::max)?;
    let bottom = shapes
        .iter()
        .map(|shape| shape.y + shape.height)
        .reduce(f64::max)?;

    Some(Rect::new(
        corner.0 + (left * scale).round() as i32,
        corner.1 + (top * scale).round() as i32,
        ((right - left) * scale).round() as i32,
        ((bottom - top) * scale).round() as i32,
    ))
}

/// Nothing while hidden: its page draws nothing then.
pub fn set_shapes(app: &AppHandle, shapes: Vec<Shape>) {
    let overlay = app.state::<Overlay>();

    if !shapes.is_empty() {
        if let Ok(mut seen) = overlay.hit_seen.lock() {
            seen.clone_from(&shapes);
        }
    }

    if let Ok(mut held) = overlay.hit.lock() {
        *held = shapes;
    };
}

/// Kept while hidden: where it will be when it shows again.
pub(super) fn seen_shapes(app: &AppHandle) -> Vec<Shape> {
    app.state::<Overlay>()
        .hit_seen
        .lock()
        .map(|shapes| shapes.clone())
        .unwrap_or_default()
}

pub(super) fn shapes(app: &AppHandle) -> Vec<Shape> {
    app.state::<Overlay>()
        .hit
        .lock()
        .map(|shapes| shapes.clone())
        .unwrap_or_default()
}

/// Told only when that changes.
pub(super) fn let_through(droppy: &WebviewWindow, overlay: &Overlay, on: bool) {
    if overlay.passing.swap(on, Ordering::Relaxed) != on {
        let _ = droppy.set_ignore_cursor_events(on);
    }
}

pub fn agent_presses(app: &AppHandle, on: bool) {
    let overlay = app.state::<Overlay>();

    overlay.agent_pressing.store(on, Ordering::Relaxed);

    // Pressing, at once; let go, the pointer watcher puts it back as the pointer stands.
    if let (true, Some(droppy)) = (on, app.get_webview_window(DROPPY)) {
        let_through(&droppy, &overlay, true);
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const BODY: Shape = Shape {
        x: 160.0,
        y: 80.0,
        width: 112.0,
        height: 112.0,
        round: true,
    };
    const STOP: Shape = Shape {
        x: 120.0,
        y: 160.0,
        width: 28.0,
        height: 28.0,
        round: false,
    };

    #[test]
    fn takes_the_mouse_only_over_droppy() {
        let shapes = [BODY, STOP];

        assert!(over(&shapes, (216.0, 136.0)));
        assert!(over(&shapes, (125.0, 165.0)));
        // The corner of the body's box is outside its round shape, and the empty window around it is not Droppy.
        assert!(!over(&shapes, (162.0, 82.0)));
        assert!(!over(&shapes, (20.0, 20.0)));
    }

    #[test]
    fn a_held_button_keeps_the_window_as_it_was_and_the_agent_always_passes() {
        let shapes = [BODY];

        assert_eq!(wanted(&shapes, (20.0, 20.0), false, false), Some(true));
        assert_eq!(wanted(&shapes, (216.0, 136.0), false, false), Some(false));
        assert_eq!(wanted(&shapes, (20.0, 20.0), false, true), None);
        assert_eq!(wanted(&shapes, (216.0, 136.0), true, false), Some(true));
        // Not told yet: the whole window takes the mouse.
        assert_eq!(wanted(&[], (20.0, 20.0), false, false), Some(false));
    }

    #[test]
    fn finds_droppy_on_the_desktop() {
        let place = on_desktop(&[BODY, STOP], (1000, 500), 1.5).unwrap();

        assert_eq!(place, Rect::new(1180, 620, 228, 168));
        assert!(on_desktop(&[], (0, 0), 1.0).is_none());
    }
}
