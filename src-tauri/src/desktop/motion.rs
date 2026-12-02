//! After HumanCursor and HumanMoveMouse (both MIT): a cubic Bézier arc whose handles lean to one side by a random
//! amount, minimum-jerk speed (Flash & Hogan), duration by Fitts's law, and now and then a small overshoot on a long
//! reach. It always ends exactly on the target.

use std::time::Duration;

use super::Bounds;

/// About 120 points a second.
const STEP_MS: f64 = 8.0;
/// `T = a + b·log2(1 + D / w)`: fast enough not to keep the user waiting.
const FITTS_A_MS: f64 = 80.0;
const FITTS_B_MS: f64 = 60.0;
const FITTS_WIDTH: f64 = 20.0;
/// Share of the distance, and at most.
const BEND_MIN: f64 = 0.03;
const BEND_MAX: f64 = 0.13;
const BEND_LIMIT: f64 = 140.0;
/// A reach at least this long overshoots this often, by this share of it (at most `OVERSHOOT_LIMIT` pixels).
const OVERSHOOT_FROM: f64 = 400.0;
const OVERSHOOT_CHANCE: f64 = 0.3;
const OVERSHOOT_SHARE: f64 = 0.035;
const OVERSHOOT_LIMIT: f64 = 22.0;
const CORRECTION_MS: f64 = 110.0;

/// Time after the start.
pub type Waypoint = ((i32, i32), Duration);

/// xorshift64*, seeded: the path differs every time, and a test can repeat one.
pub struct Wobble(u64);

impl Wobble {
    pub fn new(seed: u64) -> Self {
        Wobble(seed.max(1))
    }

    pub fn from_clock(from: (i32, i32), to: (i32, i32)) -> Self {
        let nanos = std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .map_or(0, |since| since.as_nanos() as u64);

        Wobble::new(nanos ^ ((from.0 as u64) << 48) ^ ((to.1 as u64) << 16) ^ (to.0 as u64))
    }

    pub fn next(&mut self) -> f64 {
        self.0 ^= self.0 >> 12;
        self.0 ^= self.0 << 25;
        self.0 ^= self.0 >> 27;

        (self.0.wrapping_mul(0x2545_F491_4F6C_DD1D) >> 11) as f64 / (1u64 << 53) as f64
    }

    fn between(&mut self, low: f64, high: f64) -> f64 {
        low + (high - low) * self.next()
    }
}

/// `distance` in pixels; milliseconds.
pub fn duration(distance: f64) -> f64 {
    FITTS_A_MS + FITTS_B_MS * (1.0 + distance / FITTS_WIDTH).log2()
}

/// Share of the way covered at time share `t`.
pub fn minimum_jerk(t: f64) -> f64 {
    let t = t.clamp(0.0, 1.0);

    t * t * t * (10.0 - 15.0 * t + 6.0 * t * t)
}

/// When either end is in an open menu (`popups`). From inside a menu: along its row first, then up or down (only its
/// own item's submenu opens on the way); from a menu bar title: down into the menu first, crossing no other title.
pub fn menu_corner(from: (i32, i32), to: (i32, i32), popups: &[Bounds]) -> Option<(i32, i32)> {
    let inside = |point: (i32, i32)| popups.iter().any(|popup| popup.contains(point));

    if inside(from) {
        Some((to.0, from.1))
    } else if inside(to) {
        Some((from.0, to.1))
    } else {
        None
    }
}

/// A point every `STEP_MS`, ending on `to` exactly. `steady` (a drag): straight, with no overshoot.
pub fn path(from: (i32, i32), to: (i32, i32), steady: bool, wobble: &mut Wobble) -> Vec<Waypoint> {
    let start = (f64::from(from.0), f64::from(from.1));
    let end = (f64::from(to.0), f64::from(to.1));
    let distance = (end.0 - start.0).hypot(end.1 - start.1);

    if distance < 2.0 {
        return vec![(to, Duration::ZERO)];
    }

    let overshoot = !steady && distance >= OVERSHOOT_FROM && wobble.next() < OVERSHOOT_CHANCE;
    let aim = if overshoot {
        let past = (distance * OVERSHOOT_SHARE).min(OVERSHOOT_LIMIT);
        let along = ((end.0 - start.0) / distance, (end.1 - start.1) / distance);
        let aside = wobble.between(-0.4, 0.4) * past;

        (
            end.0 + along.0 * past - along.1 * aside,
            end.1 + along.1 * past + along.0 * aside,
        )
    } else {
        end
    };

    let bend = if steady { 0.0 } else { 1.0 };
    let mut points = reach(start, aim, duration(distance), Duration::ZERO, bend, wobble);

    if overshoot {
        let landed = points.last().map_or(Duration::ZERO, |(_, at)| *at);

        points.extend(
            reach(aim, end, CORRECTION_MS, landed, 1.0, wobble)
                .into_iter()
                .skip(1),
        );
    }

    if let Some(last) = points.last_mut() {
        last.0 = to;
    }

    points
}

/// `bend` 0 is straight; times counted from `offset`.
fn reach(
    start: (f64, f64),
    end: (f64, f64),
    milliseconds: f64,
    offset: Duration,
    bend: f64,
    wobble: &mut Wobble,
) -> Vec<Waypoint> {
    let distance = (end.0 - start.0).hypot(end.1 - start.1).max(1.0);
    let normal = (-(end.1 - start.1) / distance, (end.0 - start.0) / distance);
    // Both handles lean to the same side (an arc, as a wrist swings), by their own amounts.
    let side = if wobble.next() < 0.5 { -1.0 } else { 1.0 };
    let lean = |share: f64| side * bend * (distance * share).min(BEND_LIMIT);
    let first_lean = lean(wobble.between(BEND_MIN, BEND_MAX));
    let second_lean = lean(wobble.between(BEND_MIN, BEND_MAX));
    let first = (
        start.0 + (end.0 - start.0) / 3.0 + normal.0 * first_lean,
        start.1 + (end.1 - start.1) / 3.0 + normal.1 * first_lean,
    );
    let second = (
        start.0 + (end.0 - start.0) * 2.0 / 3.0 + normal.0 * second_lean,
        start.1 + (end.1 - start.1) * 2.0 / 3.0 + normal.1 * second_lean,
    );
    let steps = ((milliseconds / STEP_MS).round() as u32).max(2);

    (0..=steps)
        .map(|step| {
            let time = f64::from(step) / f64::from(steps);
            let (x, y) = bezier(start, first, second, end, minimum_jerk(time));
            let at = offset + Duration::from_micros((time * milliseconds * 1000.0) as u64);

            ((x.round() as i32, y.round() as i32), at)
        })
        .collect()
}

fn bezier(p0: (f64, f64), p1: (f64, f64), p2: (f64, f64), p3: (f64, f64), t: f64) -> (f64, f64) {
    let u = 1.0 - t;
    let (a, b, c, d) = (u * u * u, 3.0 * u * u * t, 3.0 * u * t * t, t * t * t);

    (
        a * p0.0 + b * p1.0 + c * p2.0 + d * p3.0,
        a * p0.1 + b * p1.1 + c * p2.1 + d * p3.1,
    )
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn in_an_open_menu_the_pointer_turns_a_corner_that_crosses_no_other_title_or_item() {
        let menu = Bounds {
            x: 230,
            y: 24,
            width: 330,
            height: 260,
        };

        assert_eq!(menu_corner((270, 12), (395, 48), &[menu]), Some((270, 48)));
        assert_eq!(menu_corner((395, 48), (600, 107), &[menu]), Some((600, 48)));
        assert_eq!(menu_corner((270, 12), (395, 48), &[]), None);
    }

    #[test]
    fn a_path_starts_where_the_pointer_is_and_ends_exactly_on_the_target() {
        for seed in 1..40 {
            let points = path((100, 100), (1300, 700), false, &mut Wobble::new(seed));

            assert_eq!(points.first().map(|point| point.0), Some((100, 100)));
            assert_eq!(points.last().map(|point| point.0), Some((1300, 700)));
            assert!(points.windows(2).all(|pair| pair[1].1 >= pair[0].1));
        }
    }

    #[test]
    fn it_bends_off_the_straight_line_and_a_longer_reach_takes_longer() {
        let points = path((0, 0), (800, 0), false, &mut Wobble::new(7));
        let held = path((0, 0), (800, 0), true, &mut Wobble::new(7));

        assert!(
            held.iter().all(|((x, y), _)| *y == 0 && *x <= 800),
            "a drag goes straight and never past its end"
        );
        let furthest = points.iter().map(|((_, y), _)| y.abs()).max().unwrap_or(0);

        assert!(furthest > 3, "a straight line, not an arc");
        assert!(duration(800.0) > duration(100.0));
        assert!(
            duration(1500.0) < 600.0,
            "too slow for the user to wait for"
        );
    }

    #[test]
    fn its_speed_is_slow_at_both_ends_and_fast_in_the_middle() {
        let begin = minimum_jerk(0.1) - minimum_jerk(0.0);
        let middle = minimum_jerk(0.55) - minimum_jerk(0.45);
        let end = minimum_jerk(1.0) - minimum_jerk(0.9);

        assert!(middle > begin * 3.0 && middle > end * 3.0);
    }

    #[test]
    fn a_long_reach_sometimes_overshoots_and_comes_back() {
        let past = (1..200).any(|seed| {
            path((0, 0), (1000, 0), false, &mut Wobble::new(seed))
                .iter()
                .any(|((x, _), _)| *x > 1003)
        });

        assert!(past);
        assert!(path((0, 0), (5, 1), false, &mut Wobble::new(3)).len() > 1);
        assert_eq!(path((0, 0), (1, 0), false, &mut Wobble::new(3)).len(), 1);
    }
}
