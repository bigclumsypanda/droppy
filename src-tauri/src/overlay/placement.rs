//! Point-feature label placement (Christensen, Marks and Shieber): a dozen slots around the target scored by overlap
//! with the busy region (forbidden), the clutter under them, the distance and the way there. Staying wins small
//! changes, so it never ping-pongs.

/// Physical pixels.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct Rect {
    pub x: i32,
    pub y: i32,
    pub width: i32,
    pub height: i32,
}

impl Rect {
    pub fn new(x: i32, y: i32, width: i32, height: i32) -> Self {
        Rect {
            x,
            y,
            width: width.max(0),
            height: height.max(0),
        }
    }

    pub fn around(point: (i32, i32), radius: i32) -> Self {
        Rect::new(point.0 - radius, point.1 - radius, radius * 2, radius * 2)
    }

    pub fn right(self) -> i32 {
        self.x + self.width
    }

    pub fn bottom(self) -> i32 {
        self.y + self.height
    }

    pub fn center(self) -> (i32, i32) {
        (self.x + self.width / 2, self.y + self.height / 2)
    }

    pub fn inflate(self, by: i32) -> Self {
        Rect::new(
            self.x - by,
            self.y - by,
            self.width + by * 2,
            self.height + by * 2,
        )
    }

    pub fn overlap(self, other: Rect) -> i64 {
        let width = (self.right().min(other.right()) - self.x.max(other.x)).max(0);
        let height = (self.bottom().min(other.bottom()) - self.y.max(other.y)).max(0);

        i64::from(width) * i64::from(height)
    }

    /// The nearest place wholly inside `area`.
    pub fn inside(self, area: Rect) -> Self {
        let x = self.x.min(area.right() - self.width).max(area.x);
        let y = self.y.min(area.bottom() - self.height).max(area.y);

        Rect::new(x, y, self.width, self.height)
    }
}

pub struct Scene<'a> {
    /// A control, or a point it clicks.
    pub target: Rect,
    pub pointer: (i32, i32),
    /// In front of everything.
    pub popups: &'a [Rect],
    pub area: Rect,
    pub droppy: Rect,
    /// Kept unless it costs too much.
    pub side: Option<i32>,
}

/// The window's top-left corner, and the side (−1 left, 1 right).
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct Place {
    pub at: (i32, i32),
    pub side: i32,
    pub stays: bool,
}

const TARGET_MARGIN: i32 = 24;
const POPUP_MARGIN: i32 = 12;
const POINTER_RADIUS: i32 = 40;
/// Squares this big, this far apart.
const CORRIDOR_HALF: i32 = 30;
const CORRIDOR_STEP: f64 = 40.0;
/// A near ring and a far one.
const NEAR_GAP: i32 = 36;
const FAR_GAP: i32 = 150;
/// Centre to centre.
const LIKED_DISTANCE: f64 = 220.0;
const MARGIN: f64 = 1.0;
const SIDE_COST: f64 = 0.6;

/// Never under Droppy.
pub fn busy(scene: &Scene) -> Vec<Rect> {
    let mut busy = vec![
        scene.target.inflate(TARGET_MARGIN),
        Rect::around(scene.pointer, POINTER_RADIUS),
    ];

    busy.extend(scene.popups.iter().map(|popup| popup.inflate(POPUP_MARGIN)));

    let to = scene.target.center();
    let length = f64::from(to.0 - scene.pointer.0).hypot(f64::from(to.1 - scene.pointer.1));
    let steps = (length / CORRIDOR_STEP).ceil() as i32;

    for step in 1..steps {
        let share = f64::from(step) / f64::from(steps);
        let point = (
            scene.pointer.0 + (f64::from(to.0 - scene.pointer.0) * share) as i32,
            scene.pointer.1 + (f64::from(to.1 - scene.pointer.1) * share) as i32,
        );

        busy.push(Rect::around(point, CORRIDOR_HALF));
    }

    busy
}

/// Each wholly on the work area; side 0 above or below.
pub fn candidates(scene: &Scene) -> Vec<(Rect, i32)> {
    let (width, height) = (scene.droppy.width, scene.droppy.height);
    let target = scene.target;
    let (cx, cy) = target.center();
    let mut slots = Vec::new();

    for gap in [NEAR_GAP, FAR_GAP] {
        let left = target.x - gap - width;
        let right = target.right() + gap;
        let above = target.y - gap - height;
        let below = target.bottom() + gap;

        for (x, y, side) in [
            (right, cy - height / 2, 1),
            (left, cy - height / 2, -1),
            (cx - width / 2, above, 0),
            (cx - width / 2, below, 0),
            (right, above, 1),
            (right, below, 1),
            (left, above, -1),
            (left, below, -1),
        ] {
            slots.push((Rect::new(x, y, width, height).inside(scene.area), side));
        }
    }

    slots
}

/// `clutter`: 0 quiet … 1 busy.
pub fn choose(scene: &Scene, clutter: &dyn Fn(Rect) -> f64) -> Place {
    let busy = busy(scene);
    let here = scene.droppy.inside(scene.area);
    let target = scene.target.center();
    let here_side = if here.center().0 < target.0 { -1 } else { 1 };

    let cost = |slot: Rect, side: i32, stays: bool| -> f64 {
        let area = f64::from(slot.width.max(1)) * f64::from(slot.height.max(1));
        let covered: i64 = busy.iter().map(|rect| slot.overlap(*rect)).sum();
        let (sx, sy) = slot.center();
        let distance = f64::from(sx - target.0).hypot(f64::from(sy - target.1));
        let travel = f64::from(slot.x - here.x).hypot(f64::from(slot.y - here.y));

        1000.0 * (covered as f64 / area).min(1.0)
            + 3.0 * clutter(slot)
            + (distance - LIKED_DISTANCE).abs() / 100.0
            + 1.5 * travel / 300.0
            + if side != 0 && scene.side.is_some_and(|last| last != side) {
                SIDE_COST
            } else {
                0.0
            }
            - if stays { 1.5 } else { 0.0 }
    };

    let staying = cost(here, here_side, true);
    let best = candidates(scene)
        .into_iter()
        .map(|(slot, side)| (cost(slot, side, false), slot, side))
        .min_by(|one, other| one.0.total_cmp(&other.0));
    let covers = |slot: Rect| busy.iter().any(|rect| slot.overlap(*rect) > 0);
    let here_is_busy = covers(here);

    // Off a busy place only to a free one; otherwise only for a clearly better one: no hopping from busy to busy.
    match best {
        Some((value, slot, side))
            if (here_is_busy && !covers(slot)) || value + MARGIN < staying =>
        {
            Place {
                at: (slot.x, slot.y),
                side,
                stays: false,
            }
        }
        _ => Place {
            at: (here.x, here.y),
            side: here_side,
            stays: true,
        },
    }
    .keep_side(scene.side)
}

impl Place {
    /// A place above or below the target has no side of its own: the last one is kept.
    fn keep_side(self, last: Option<i32>) -> Self {
        match (self.side, last) {
            (0, Some(last)) => Place { side: last, ..self },
            _ => self,
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn scene<'a>(droppy: Rect, popups: &'a [Rect]) -> Scene<'a> {
        Scene {
            target: Rect::new(900, 500, 120, 30),
            pointer: (400, 300),
            popups,
            area: Rect::new(0, 0, 1920, 1040),
            droppy,
            side: None,
        }
    }

    #[test]
    fn droppy_never_lands_on_the_target_or_on_the_way_to_it() {
        let over_target = Rect::new(880, 470, 300, 210);
        let place = choose(&scene(over_target, &[]), &|_| 0.0);
        let landed = Rect::new(place.at.0, place.at.1, 300, 210);

        assert!(!place.stays);
        assert!(busy(&scene(over_target, &[]))
            .iter()
            .all(|rect| landed.overlap(*rect) == 0));
    }

    #[test]
    fn a_free_place_near_the_target_is_kept_and_a_popup_moves_droppy_off() {
        let beside = Rect::new(1080, 400, 300, 210);

        assert!(choose(&scene(beside, &[]), &|_| 0.0).stays);

        let menu = [Rect::new(1040, 380, 260, 300)];
        let place = choose(&scene(beside, &menu), &|_| 0.0);

        assert!(!place.stays);
        assert_eq!(
            Rect::new(place.at.0, place.at.1, 300, 210).overlap(menu[0].inflate(12)),
            0
        );
    }

    #[test]
    fn every_slot_is_on_the_screen_and_quiet_places_win() {
        let edge = Scene {
            target: Rect::new(1850, 1000, 60, 30),
            ..scene(Rect::new(100, 100, 300, 210), &[])
        };

        assert!(candidates(&edge)
            .iter()
            .all(|(slot, _)| slot.x >= 0 && slot.right() <= 1920 && slot.bottom() <= 1040));

        let quiet_left = |slot: Rect| if slot.center().0 < 900 { 0.0 } else { 1.0 };
        let place = choose(&scene(Rect::new(880, 470, 300, 210), &[]), &quiet_left);

        assert_eq!(place.side, -1);
    }

    #[test]
    fn a_target_too_big_to_stand_clear_of_leaves_droppy_where_it_is() {
        let pane = Scene {
            target: Rect::new(0, 0, 1920, 1040),
            ..scene(Rect::new(100, 100, 300, 210), &[])
        };

        assert!(choose(&pane, &|_| 0.0).stays);
    }
}
