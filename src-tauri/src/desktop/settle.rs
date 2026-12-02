//! The window's coarse print (`PRINT`² brightness cells) is taken before the action and every `POLL` after. It
//! settled once it changed and two prints in a row agree, or nothing changed for `QUIET`. A window that never stops
//! moving (a game, a video) is taken as it is when `max` has passed.

use std::time::{Duration, Instant};

use image::{imageops, RgbaImage};

const PRINT: u32 = 16;
/// JPEG-free captures still flicker by a level or two.
const CELL: u8 = 4;
const POLL: Duration = Duration::from_millis(40);
/// Nothing changed for this long after the action: there is nothing to wait for.
const QUIET: Duration = Duration::from_millis(200);

/// Its top-left corner on the desktop.
pub type Frame = (RgbaImage, (i32, i32));

/// Row by row.
pub fn print(picture: &RgbaImage) -> Vec<u8> {
    imageops::thumbnail(picture, PRINT, PRINT)
        .pixels()
        .map(|pixel| {
            let [red, green, blue, _] = pixel.0;

            ((u32::from(red) * 299 + u32::from(green) * 587 + u32::from(blue) * 114) / 1000) as u8
        })
        .collect()
}

pub fn differs(one: &[u8], other: &[u8]) -> bool {
    one.len() != other.len()
        || one
            .iter()
            .zip(other)
            .any(|(left, right)| left.abs_diff(*right) > CELL)
}

pub fn settled(changed: bool, still: bool, elapsed: Duration, max: Duration) -> bool {
    elapsed >= max || (changed && still) || (!changed && elapsed >= QUIET)
}

/// Also answers whether it was still moving when `max` ran out; `before` is its print before the action.
pub fn wait<F>(
    before: Option<Vec<u8>>,
    max: Duration,
    mut capture: F,
) -> Result<(Frame, bool), String>
where
    F: FnMut() -> Result<Frame, String>,
{
    let start = Instant::now();
    let mut frame = capture()?;
    let mut last = print(&frame.0);
    let before = before.unwrap_or_else(|| last.clone());
    let mut changed = differs(&before, &last);
    let mut still = false;

    while !settled(changed, false, start.elapsed(), max) {
        std::thread::sleep(POLL.min(max.saturating_sub(start.elapsed())));

        let next = capture()?;
        let printed = print(&next.0);
        still = !differs(&last, &printed);

        changed |= differs(&before, &printed);
        frame = next;
        last = printed;

        if settled(changed, still, start.elapsed(), max) {
            break;
        }
    }

    let moving = changed && !still && start.elapsed() >= max;

    Ok((frame, moving))
}

#[cfg(test)]
mod tests {
    use super::*;
    use image::Rgba;

    fn flat(level: u8) -> Frame {
        (
            RgbaImage::from_pixel(32, 32, Rgba([level, level, level, 255])),
            (0, 0),
        )
    }

    #[test]
    fn a_print_tells_a_changed_picture_from_a_flicker() {
        let dark = print(&flat(10).0);

        assert!(!differs(&dark, &print(&flat(13).0)));
        assert!(differs(&dark, &print(&flat(40).0)));
    }

    #[test]
    fn waits_for_a_change_to_stop_and_gives_the_last_picture() {
        let mut levels = vec![10, 40, 80, 120, 120].into_iter();
        let started = Instant::now();
        let ((picture, _), moving) =
            wait(Some(print(&flat(10).0)), Duration::from_millis(500), || {
                Ok(flat(levels.next().unwrap_or(120)))
            })
            .expect("settles");

        assert_eq!(picture.get_pixel(0, 0).0[0], 120);
        assert!(!moving);
        assert!(started.elapsed() < Duration::from_millis(400));
    }

    #[test]
    fn stops_soon_when_nothing_changes_and_at_max_when_it_never_stops() {
        let started = Instant::now();
        wait(Some(print(&flat(10).0)), Duration::from_millis(500), || {
            Ok(flat(10))
        })
        .expect("quiet");
        let quiet = started.elapsed();

        assert!(quiet >= QUIET && quiet < Duration::from_millis(400));

        let mut level = 0u8;
        let started = Instant::now();
        wait(None, Duration::from_millis(300), || {
            level = level.wrapping_add(50);

            Ok(flat(level))
        })
        .expect("moving");

        assert!(started.elapsed() >= Duration::from_millis(300));
    }
}
