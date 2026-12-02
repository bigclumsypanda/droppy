//! A critically damped spring (Unity's SmoothDamp form) on its own ticker, so a goal changing mid-flight bends the
//! path without a jolt. Someone else moving the window (a drag) ends the trip.

use std::sync::Mutex;
use std::time::Duration;

use tauri::{AppHandle, Emitter, Manager, PhysicalPosition};

use super::placement::Rect;

const TICK: Duration = Duration::from_millis(16);
const IDLE: Duration = Duration::from_millis(40);
/// About how long it takes to get most of the way.
const SMOOTH_TIME: f64 = 0.22;
/// Physical pixels a second.
const MAX_SPEED: f64 = 2600.0;
const ARRIVED: f64 = 0.6;
const STILL: f64 = 8.0;
/// Within this far of its goal the window glides the rest at least `TAIL_SPEED` (physical pixels a second): a spring's
/// last pixels crawl, and a window moves by whole pixels, so a crawl shows as steps, a jitter where it stops.
const TAIL: f64 = 28.0;
const TAIL_SPEED: f64 = 240.0;
/// A waypoint is let go this close, the trip bending on to the goal.
const WAYPOINT_REACHED: f64 = 80.0;
const MOVED_BY_OTHERS: i32 = 3;

/// Position, velocity, and where the mover last put it.
type Motion = ((f64, f64), (f64, f64), (i32, i32));

/// Pushed out until both halves of the way around the corner are clear.
const DETOUR_PUSHES: [i32; 7] = [0, 40, 80, 160, 240, 320, 480];

#[derive(Debug, Clone, Copy)]
struct Trip {
    goal: (f64, f64),
    via: Option<(f64, f64)>,
}

#[derive(Default)]
pub struct Mover {
    trip: Mutex<Option<Trip>>,
}

impl Mover {
    /// `goal` is the window's top-left corner.
    pub fn go(&self, from: (i32, i32), goal: (i32, i32), size: (i32, i32), busy: Option<Rect>) {
        let goal = (f64::from(goal.0), f64::from(goal.1));
        let via = busy.and_then(|busy| detour(from, (goal.0 as i32, goal.1 as i32), size, busy));

        if let Ok(mut trip) = self.trip.lock() {
            *trip = Some(Trip {
                goal,
                via: via.map(|(x, y)| (f64::from(x), f64::from(y))),
            });
        }
    }

    pub fn stop(&self) {
        if let Ok(mut trip) = self.trip.lock() {
            *trip = None;
        }
    }

    fn trip(&self) -> Option<Trip> {
        self.trip.lock().ok().and_then(|trip| *trip)
    }

    /// The top-left corner; none while it stands.
    pub fn goal(&self) -> Option<(i32, i32)> {
        self.trip()
            .map(|trip| (trip.goal.0.round() as i32, trip.goal.1.round() as i32))
    }

    fn arrived_at_waypoint(&self) {
        if let Ok(mut trip) = self.trip.lock() {
            if let Some(trip) = trip.as_mut() {
                trip.via = None;
            }
        }
    }
}

pub fn spring_step(position: f64, velocity: f64, goal: f64, dt: f64) -> (f64, f64) {
    let omega = 2.0 / SMOOTH_TIME;
    let x = omega * dt;
    let decay = 1.0 / (1.0 + x + 0.48 * x * x + 0.235 * x * x * x);
    let limit = MAX_SPEED * SMOOTH_TIME;
    let change = (position - goal).clamp(-limit, limit);
    let target = position - change;
    let temp = (velocity + omega * change) * dt;
    let velocity = (velocity - omega * temp) * decay;
    let mut next = target + (change + temp) * decay;

    // Never past the goal: overshooting it would look like a slip, not a stop.
    if (goal - position > 0.0) == (next > goal) {
        next = goal;

        return (next, 0.0);
    }

    (next, velocity)
}

/// The spring's `next`, or, near the goal with the spring crawling, a firm glide straight on (never past it).
pub fn finish(position: (f64, f64), next: (f64, f64), goal: (f64, f64), dt: f64) -> (f64, f64) {
    let left = (goal.0 - next.0).hypot(goal.1 - next.1);
    let step = (next.0 - position.0).hypot(next.1 - position.1);
    let least = TAIL_SPEED * dt;

    if left >= TAIL || step >= least {
        return next;
    }

    let from_here = (goal.0 - position.0).hypot(goal.1 - position.1);

    if from_here <= least {
        return goal;
    }

    let share = least / from_here;

    (
        position.0 + (goal.0 - position.0) * share,
        position.1 + (goal.1 - position.1) * share,
    )
}

/// Grown by the window's half size.
pub fn detour(
    from: (i32, i32),
    goal: (i32, i32),
    size: (i32, i32),
    busy: Rect,
) -> Option<(i32, i32)> {
    let grown = Rect::new(
        busy.x - size.0,
        busy.y - size.1,
        busy.width + size.0,
        busy.height + size.1,
    );

    if !crosses(from, goal, grown) {
        return None;
    }

    let corners = [
        ((grown.x - 1, grown.y - 1), (-1, -1)),
        ((grown.right() + 1, grown.y - 1), (1, -1)),
        ((grown.x - 1, grown.bottom() + 1), (-1, 1)),
        ((grown.right() + 1, grown.bottom() + 1), (1, 1)),
    ];

    // The nearest corner first; pushed out along its diagonal until neither half of the way crosses the busy place.
    DETOUR_PUSHES.iter().find_map(|push| {
        corners
            .iter()
            .map(|((x, y), (dx, dy))| (x + dx * push, y + dy * push))
            .filter(|corner| !crosses(from, *corner, grown) && !crosses(*corner, goal, grown))
            .min_by_key(|corner| {
                let first = f64::from(corner.0 - from.0).hypot(f64::from(corner.1 - from.1));
                let second = f64::from(goal.0 - corner.0).hypot(f64::from(goal.1 - corner.1));

                (first + second) as i64
            })
    })
}

/// Sampled finely.
fn crosses(a: (i32, i32), b: (i32, i32), rect: Rect) -> bool {
    let length = f64::from(b.0 - a.0).hypot(f64::from(b.1 - a.1));
    let steps = (length / 8.0).ceil().max(1.0) as i32;

    (1..steps).any(|step| {
        let share = f64::from(step) / f64::from(steps);
        let x = a.0 + (f64::from(b.0 - a.0) * share) as i32;
        let y = a.1 + (f64::from(b.1 - a.1) * share) as i32;

        x > rect.x && x < rect.right() && y > rect.y && y < rect.bottom()
    })
}

pub fn run(app: &AppHandle, label: &'static str) {
    let handle = app.clone();

    std::thread::spawn(move || {
        let mut motion: Option<Motion> = None;

        loop {
            let Some(trip) = handle.state::<super::Overlay>().mover.trip() else {
                if motion.take().is_some() {
                    let _ = handle.emit_to(label, "droppy:motion", (0.0, 0.0));
                }

                std::thread::sleep(IDLE);

                continue;
            };
            let Some(window) = handle.get_webview_window(label) else {
                std::thread::sleep(IDLE);

                continue;
            };
            let Ok(actual) = window.outer_position() else {
                std::thread::sleep(IDLE);

                continue;
            };

            // A trip starts from where the window stands; one moved by someone else (a drag) ends there.
            let ((x, y), (vx, vy)) = match motion {
                Some((position, velocity, placed))
                    if (actual.x - placed.0).abs() <= MOVED_BY_OTHERS
                        && (actual.y - placed.1).abs() <= MOVED_BY_OTHERS =>
                {
                    (position, velocity)
                }
                Some(_) => {
                    handle.state::<super::Overlay>().mover.stop();
                    motion = None;

                    continue;
                }
                None => ((f64::from(actual.x), f64::from(actual.y)), (0.0, 0.0)),
            };
            let aim = trip.via.unwrap_or(trip.goal);
            let dt = TICK.as_secs_f64();
            let (sx, nvx) = spring_step(x, vx, aim.0, dt);
            let (sy, nvy) = spring_step(y, vy, aim.1, dt);
            let (nx, ny) = if trip.via.is_none() {
                finish((x, y), (sx, sy), trip.goal, dt)
            } else {
                (sx, sy)
            };
            let at = (nx.round() as i32, ny.round() as i32);

            // Written under the trip's lock, and only while the trip is still on: a `stop` then a `set_position` by
            // someone else is never overwritten by a tick already under way.
            {
                let overlay = handle.state::<super::Overlay>();
                let Ok(current) = overlay.mover.trip.lock() else {
                    continue;
                };

                if current.is_none() {
                    motion = None;

                    continue;
                }

                let _ = window.set_position(PhysicalPosition::new(at.0, at.1));
            }

            if let Some(via) = trip.via {
                if (nx - via.0).hypot(ny - via.1) < WAYPOINT_REACHED {
                    handle.state::<super::Overlay>().mover.arrived_at_waypoint();
                }
            }

            let scale = window.scale_factor().unwrap_or(1.0);
            let _ = handle.emit_to(label, "droppy:motion", (nvx / scale, nvy / scale));

            let left = (nx - trip.goal.0).hypot(ny - trip.goal.1);
            let done =
                trip.via.is_none() && (left < 0.01 || (left < ARRIVED && nvx.hypot(nvy) < STILL));

            if done {
                handle.state::<super::Overlay>().mover.stop();
                motion = Some(((nx, ny), (0.0, 0.0), at));
            } else {
                motion = Some(((nx, ny), (nvx, nvy), at));
            }

            std::thread::sleep(TICK);
        }
    });
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_spring_starts_soft_speeds_up_and_settles_without_passing_the_goal() {
        let (mut position, mut velocity) = (0.0, 0.0);
        let mut speeds = Vec::new();

        for _ in 0..90 {
            (position, velocity) = spring_step(position, velocity, 500.0, 0.016);
            speeds.push(velocity.abs());
            assert!(position <= 500.0);
        }

        assert!((position - 500.0).abs() < 1.0);
        let fastest = speeds.iter().cloned().fold(0.0, f64::max);
        assert!(speeds[0] < fastest && speeds[89] < fastest / 10.0);
        assert!(fastest <= MAX_SPEED + 1.0);
    }

    #[test]
    fn the_last_pixels_are_glided_to_the_goal_not_crawled() {
        let dt = 0.016;
        // Ten pixels away and the spring creeping a fraction of a pixel a tick: it glides at least the tail's speed.
        let next = finish((990.0, 0.0), (990.3, 0.0), (1000.0, 0.0), dt);

        assert!((next.0 - (990.0 + TAIL_SPEED * dt)).abs() < 1e-9);
        // Within one tick's glide it lands exactly on the goal, never past it.
        assert_eq!(
            finish((999.0, 0.0), (999.1, 0.0), (1000.0, 0.0), dt),
            (1000.0, 0.0)
        );
        // Far away, or moving fast enough, the spring decides.
        assert_eq!(
            finish((0.0, 0.0), (20.0, 0.0), (1000.0, 0.0), dt),
            (20.0, 0.0)
        );
    }

    #[test]
    fn a_way_across_the_busy_place_goes_round_its_corner() {
        let busy = Rect::new(400, 400, 200, 100);
        let corner = detour((100, 440), (800, 440), (60, 40), busy).expect("a detour");

        assert!(corner.1 < 360 || corner.1 > 500);
        assert!(detour((100, 100), (800, 100), (60, 40), busy).is_none());
    }
}
