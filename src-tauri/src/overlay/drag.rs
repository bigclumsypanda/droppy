//! Not the system's window drag: Windows stops a dragged window's top at the screen's top, and Droppy's body is drawn
//! low in its window, so it could never reach the top of the screen.

use std::collections::VecDeque;
use std::time::{Duration, Instant};

use serde::Serialize;
use tauri::{AppHandle, Emitter, Manager, PhysicalPosition, WebviewWindow};

use super::{keep_on_screen, DROPPY};

const STEP: Duration = Duration::from_millis(8);
/// How often the floating page is told how fast it is carried (`droppy:carry`), and over how long the speed is smoothed.
const TELL_EVERY: Duration = Duration::from_millis(16);
const SMOOTH_SECONDS: f64 = 0.04;
/// Turns back of at least this many pixels, this many within this time: shaken, not carried somewhere.
const SHAKE_SWING: i32 = 80;
const SHAKE_TURNS: usize = 4;
const SHAKE_WITHIN: Duration = Duration::from_millis(1200);

/// Told to the main window when the user lets go (`droppy:dragged`); `droppy:drag-start` as they take it. The floating page is
/// told `droppy:carry`: CSS pixels a second while it is carried, null once let go.
#[derive(Clone, Serialize)]
struct Dragged {
    from: &'static str,
    to: &'static str,
    shaken: bool,
}

pub fn drag(app: &AppHandle) {
    let Some(droppy) = app.get_webview_window(DROPPY) else {
        return;
    };
    let (Ok(place), Ok(pointer)) = (droppy.outer_position(), app.cursor_position()) else {
        return;
    };
    let grab = (
        pointer.x - f64::from(place.x),
        pointer.y - f64::from(place.y),
    );
    let handle = app.clone();
    let from = region(&droppy);

    let _ = app.emit_to("main", "droppy:drag-start", ());
    let scale = droppy.scale_factor().unwrap_or(1.0);

    std::thread::spawn(move || {
        let buttons = crate::system::buttons::current();
        let mut last = (place.x, place.y);
        let mut shake = Shake::new(last);
        let mut carry = Carry::new(last, Instant::now());

        while buttons.any_down() {
            if let Ok(pointer) = handle.cursor_position() {
                let next = following(pointer.x, pointer.y, grab);

                if next != last {
                    let _ = droppy.set_position(PhysicalPosition::new(next.0, next.1));
                    shake.moved(next, Instant::now());
                    last = next;
                }
            }

            if let Some(velocity) = carry.step(last, Instant::now()) {
                let told = Some((velocity.0 / scale, velocity.1 / scale));
                let _ = handle.emit_to(DROPPY, "droppy:carry", told);
            }

            std::thread::sleep(STEP);
        }

        let _ = handle.emit_to(DROPPY, "droppy:carry", None::<(f64, f64)>);
        keep_on_screen(&handle, &droppy);

        let _ = handle.emit_to(
            "main",
            "droppy:dragged",
            Dragged {
                from,
                to: region(&droppy),
                shaken: shake.shaken,
            },
        );
    });
}

/// Where on its screen the window's middle is, in thirds.
fn region(droppy: &WebviewWindow) -> &'static str {
    let (Ok(place), Ok(size), Ok(Some(screen))) = (
        droppy.outer_position(),
        droppy.outer_size(),
        droppy.current_monitor(),
    ) else {
        return "middle";
    };
    let third = |at: i32, start: i32, length: u32| {
        ((f64::from(at - start) / f64::from(length.max(1)) * 3.0).floor() as i32).clamp(0, 2)
            as usize
    };
    let column = third(
        place.x + size.width as i32 / 2,
        screen.position().x,
        screen.size().width,
    );
    let row = third(
        place.y + size.height as i32 / 2,
        screen.position().y,
        screen.size().height,
    );

    [
        ["top left", "top", "top right"],
        ["left", "middle", "right"],
        ["bottom left", "bottom", "bottom right"],
    ][row][column]
}

/// How fast the window is carried, in physical pixels a second, smoothed over a few steps (a hand's motion comes in jumps).
struct Carry {
    at: (i32, i32),
    when: Instant,
    velocity: (f64, f64),
    told_at: Option<Instant>,
    told_still: bool,
}

impl Carry {
    fn new(at: (i32, i32), now: Instant) -> Self {
        Self {
            at,
            when: now,
            velocity: (0.0, 0.0),
            told_at: None,
            told_still: false,
        }
    }

    /// The velocity to tell now, if it is time; standing still is told once.
    fn step(&mut self, at: (i32, i32), now: Instant) -> Option<(f64, f64)> {
        let seconds = now.duration_since(self.when).as_secs_f64();

        if seconds <= 0.0 {
            return None;
        }

        let keep = (-seconds / SMOOTH_SECONDS).exp();
        let across = f64::from(at.0 - self.at.0) / seconds;
        let down = f64::from(at.1 - self.at.1) / seconds;

        self.velocity = (
            self.velocity.0 * keep + across * (1.0 - keep),
            self.velocity.1 * keep + down * (1.0 - keep),
        );
        self.at = at;
        self.when = now;

        if self
            .told_at
            .is_some_and(|told| now.duration_since(told) < TELL_EVERY)
        {
            return None;
        }

        let still = self.velocity.0.hypot(self.velocity.1) < 1.0;

        if still && self.told_still {
            return None;
        }

        self.told_at = Some(now);
        self.told_still = still;

        Some(if still { (0.0, 0.0) } else { self.velocity })
    }
}

struct Shake {
    /// Per axis: the farthest point this way, and the way (−1, 0 before any, 1).
    axes: [(i32, i32); 2],
    turns: VecDeque<Instant>,
    shaken: bool,
}

impl Shake {
    fn new(at: (i32, i32)) -> Self {
        Self {
            axes: [(at.0, 0), (at.1, 0)],
            turns: VecDeque::new(),
            shaken: false,
        }
    }

    fn moved(&mut self, at: (i32, i32), now: Instant) {
        for ((extreme, way), value) in self.axes.iter_mut().zip([at.0, at.1]) {
            let delta = value - *extreme;

            if *way == 0 || delta.signum() == *way {
                if *way != 0 || delta.abs() >= SHAKE_SWING {
                    *way = delta.signum();
                    *extreme = value;
                }
            } else if delta.abs() >= SHAKE_SWING {
                *way = delta.signum();
                *extreme = value;
                self.turns.push_back(now);
            }
        }

        while self
            .turns
            .front()
            .is_some_and(|turn| now.duration_since(*turn) > SHAKE_WITHIN)
        {
            self.turns.pop_front();
        }

        self.shaken |= self.turns.len() >= SHAKE_TURNS;
    }
}

fn following(x: f64, y: f64, grab: (f64, f64)) -> (i32, i32) {
    ((x - grab.0).round() as i32, (y - grab.1).round() as i32)
}

#[cfg(test)]
mod tests {
    use std::time::{Duration, Instant};

    use super::{following, Carry, Shake};

    fn carried(points: &[(i32, i32)], step: Duration) -> bool {
        let start = Instant::now();
        let mut shake = Shake::new(points[0]);

        for (index, point) in points.iter().enumerate() {
            shake.moved(*point, start + step * index as u32);
        }

        shake.shaken
    }

    #[test]
    fn quick_swings_back_and_forth_shake_but_a_long_carry_or_slow_swings_do_not() {
        let swings = [
            (0, 0),
            (150, 0),
            (0, 10),
            (150, 0),
            (0, 0),
            (150, 10),
            (0, 0),
        ];

        assert!(carried(&swings, Duration::from_millis(100)));
        assert!(!carried(&swings, Duration::from_millis(600)));
        assert!(!carried(
            &[
                (0, 0),
                (300, 50),
                (600, 100),
                (900, 200),
                (850, 180),
                (1200, 300)
            ],
            Duration::from_millis(100)
        ));
    }

    #[test]
    fn the_window_goes_where_the_pointer_holds_it_even_above_the_screen() {
        assert_eq!(following(500.0, 120.0, (195.0, 333.0)), (305, -213));
        assert_eq!(following(10.4, 10.6, (0.0, 0.0)), (10, 11));
    }

    #[test]
    fn a_carry_is_told_smoothed_now_and_then_and_standing_still_once() {
        let start = Instant::now();
        let mut carry = Carry::new((0, 0), start);
        let mut told = Vec::new();

        for step in 1..=90_u32 {
            let at = if step <= 25 {
                (step as i32 * 8, 0)
            } else {
                (200, 0)
            };

            if let Some(velocity) = carry.step(at, start + Duration::from_millis(8) * step) {
                told.push(velocity);
            }
        }

        assert!(told.len() < 45);
        assert!(told.iter().any(|velocity| velocity.0 > 800.0));
        assert_eq!(told.last(), Some(&(0.0, 0.0)));
        assert_eq!(
            told.iter()
                .filter(|velocity| **velocity == (0.0, 0.0))
                .count(),
            1
        );
    }
}
