//! All in the desktop's own units, the same as a window's bounds. Every system lists them through `xcap`; one that
//! knows the work area better says it (`Platform::screens`).

use super::Bounds;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct Screen {
    pub bounds: Bounds,
    /// Without the taskbar (Windows) or the menu bar and the Dock (macOS).
    pub work: Bounds,
    /// 150 when the system enlarges what it draws by half.
    pub scale_percent: u32,
    pub primary: bool,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Side {
    Left,
    Right,
}

/// The main one first, then left to right; the work area is the whole screen.
pub fn all() -> Vec<Screen> {
    let mut screens: Vec<Screen> = xcap::Monitor::all()
        .unwrap_or_default()
        .iter()
        .filter_map(|monitor| {
            let bounds = Bounds {
                x: monitor.x().ok()?,
                y: monitor.y().ok()?,
                width: monitor.width().ok()? as i32,
                height: monitor.height().ok()? as i32,
            };

            Some(Screen {
                bounds,
                work: bounds,
                scale_percent: (monitor.scale_factor().unwrap_or(1.0) * 100.0).round() as u32,
                primary: monitor.is_primary().unwrap_or(false),
            })
        })
        .collect();

    screens.sort_by_key(|screen| (!screen.primary, screen.bounds.x, screen.bounds.y));

    screens
}

/// From 1: the screen holding the middle of `bounds`, else the one it overlaps most.
pub fn number_of(screens: &[Screen], bounds: &Bounds) -> Option<usize> {
    let middle = bounds.center();

    screens
        .iter()
        .position(|screen| screen.bounds.contains(middle))
        .or_else(|| {
            screens
                .iter()
                .enumerate()
                .filter(|(_, screen)| screen.bounds.intersects(bounds))
                .max_by_key(|(_, screen)| overlap(&screen.bounds, bounds))
                .map(|(index, _)| index)
        })
        .map(|index| index + 1)
}

/// From 1, or a refusal that says which there are.
pub fn numbered(screens: &[Screen], number: usize) -> Result<Screen, String> {
    number
        .checked_sub(1)
        .and_then(|index| screens.get(index))
        .copied()
        .ok_or_else(|| {
            format!(
                "there is no screen {number}; there {}",
                match screens.len() {
                    1 => "is one screen".to_string(),
                    count => format!("are {count} screens, 1 to {count}"),
                }
            )
        })
}

pub fn half(work: Bounds, side: Side) -> Bounds {
    let left = work.width / 2;

    match side {
        Side::Left => Bounds {
            width: left,
            ..work
        },
        Side::Right => Bounds {
            x: work.x + left,
            width: work.width - left,
            ..work
        },
    }
}

/// The same place within the work area (as far across and down), shrunk to fit a smaller work area.
pub fn moved_onto(window: Bounds, from: &Screen, to: &Screen) -> Bounds {
    let width = window.width.min(to.work.width);
    let height = window.height.min(to.work.height);
    let across = share(window.x - from.work.x, from.work.width - window.width);
    let down = share(window.y - from.work.y, from.work.height - window.height);

    Bounds {
        x: to.work.x + ((to.work.width - width) as f64 * across).round() as i32,
        y: to.work.y + ((to.work.height - height) as f64 * down).round() as i32,
        width,
        height,
    }
}

/// `Screens: 1: 2560×1440 at 0, 0, 150 %, main; 2: …`.
pub fn describe(screens: &[Screen]) -> String {
    if screens.is_empty() {
        return "Screens: unknown".into();
    }

    let listed = screens
        .iter()
        .enumerate()
        .map(|(index, screen)| {
            let work = if screen.work == screen.bounds {
                String::new()
            } else {
                format!(", windows kept to {}", place(&screen.work))
            };
            let main = if screen.primary { ", main" } else { "" };

            format!(
                "{}: {}{work}, {} %{main}",
                index + 1,
                place(&screen.bounds),
                screen.scale_percent
            )
        })
        .collect::<Vec<_>>()
        .join("; ");

    format!("Screens: {listed}")
}

/// `1200×800 at 100, 50`.
pub fn place(bounds: &Bounds) -> String {
    format!(
        "{}×{} at {}, {}",
        bounds.width, bounds.height, bounds.x, bounds.y
    )
}

/// 0 to 1; the middle when there is no room.
fn share(offset: i32, room: i32) -> f64 {
    if room <= 0 {
        return 0.5;
    }

    (f64::from(offset) / f64::from(room)).clamp(0.0, 1.0)
}

fn overlap(first: &Bounds, second: &Bounds) -> i64 {
    let width = (first.x + first.width).min(second.x + second.width) - first.x.max(second.x);
    let height = (first.y + first.height).min(second.y + second.height) - first.y.max(second.y);

    i64::from(width.max(0)) * i64::from(height.max(0))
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

    fn screen(bounds: Bounds, work: Bounds, primary: bool) -> Screen {
        Screen {
            bounds,
            work,
            scale_percent: 100,
            primary,
        }
    }

    #[test]
    fn halves_split_the_work_area_without_losing_a_pixel() {
        let work = rect(0, 0, 1921, 1040);

        assert_eq!(half(work, Side::Left), rect(0, 0, 960, 1040));
        assert_eq!(half(work, Side::Right), rect(960, 0, 961, 1040));
    }

    #[test]
    fn a_window_keeps_its_place_on_the_other_screen_and_fits_it() {
        let first = screen(rect(0, 0, 2560, 1440), rect(0, 0, 2560, 1392), true);
        let second = screen(rect(2560, 0, 1920, 1080), rect(2560, 0, 1920, 1040), false);

        let middle = moved_onto(rect(780, 296, 1000, 800), &first, &second);
        assert_eq!(middle, rect(3020, 120, 1000, 800));

        let big = moved_onto(rect(0, 0, 2560, 1392), &first, &second);
        assert_eq!(big, rect(2560, 0, 1920, 1040));
    }

    #[test]
    fn a_window_is_on_the_screen_that_holds_its_middle() {
        let screens = [
            screen(rect(0, 0, 1920, 1080), rect(0, 0, 1920, 1040), true),
            screen(rect(1920, 0, 1920, 1080), rect(1920, 0, 1920, 1080), false),
        ];

        assert_eq!(number_of(&screens, &rect(1800, 100, 600, 400)), Some(2));
        assert_eq!(number_of(&screens, &rect(100, 100, 600, 400)), Some(1));
        assert!(numbered(&screens, 3).unwrap_err().contains("are 2 screens"));
        assert!(describe(&screens).starts_with(
            "Screens: 1: 1920×1080 at 0, 0, windows kept to 1920×1040 at 0, 0, 100 %, main; 2:"
        ));
    }
}
