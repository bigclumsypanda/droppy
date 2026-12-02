use enigo::Mouse;

use super::super::settle::Frame;
use super::super::{marks, pictures, Shot, ShotInfo, WindowInfo};
use super::{Hands, RING_RADIUS};

#[derive(Clone, Copy)]
pub(super) struct ShotFrame {
    pub(super) origin: (i32, i32),
    pub(super) scale: f64,
    pub(super) size: (u32, u32),
}

impl Hands {
    /// The pointer takes this picture's pixels from now on.
    pub(super) fn picture(
        &mut self,
        window: WindowInfo,
        frame: Frame,
        numbered: bool,
        max_side: u32,
        rings: &[(i32, i32)],
    ) -> Result<Shot, String> {
        let (mut picture, origin) = frame;
        let screen = (picture.width(), picture.height());
        // The marks are drawn before the picture is shrunk to `max_side`: as much bigger as it will shrink, so a big
        // window's numbers and rings stay as readable as a small one's.
        let longest = picture.width().max(picture.height()).max(1);
        let pixel = marks::for_shrink((f64::from(max_side) / f64::from(longest)).min(1.0));

        if numbered {
            marks::draw(&mut picture, origin, &self.targets, pixel);
        }

        pictures::ring(&mut picture, origin, rings, RING_RADIUS, pixel);

        let (small, scale) = pictures::fit(picture, max_side, false);
        let size = (small.width(), small.height());
        let mut shot = pictures::jpeg(small)?;
        let frame = ShotFrame {
            origin,
            scale,
            size,
        };

        shot.frame = Some(self.info(frame, screen, Some(window.handle), numbered));
        self.shot = Some(frame);
        self.window = Some(window);

        Ok(shot)
    }

    pub(super) fn info(
        &mut self,
        frame: ShotFrame,
        screen: (u32, u32),
        handle: Option<i64>,
        numbered: bool,
    ) -> ShotInfo {
        let pointer = self
            .input()
            .ok()
            .and_then(|input| input.location().ok())
            .and_then(|at| frame.to_picture(at));

        ShotInfo {
            screen_width: screen.0,
            screen_height: screen.1,
            per_pixel: (100.0 / frame.scale).round() / 100.0,
            scale_percent: handle
                .and_then(|handle| self.platform.dpi(handle))
                .map(|dpi| (dpi * 100 + 48) / 96),
            pointer,
            numbered,
            moving: std::mem::take(&mut self.moving),
            close_up: false,
        }
    }
}

impl ShotFrame {
    /// A point off the picture it was read from is refused, saying the picture's size.
    pub(super) fn check(self, at: (f64, f64)) -> Result<(), String> {
        let (width, height) = (f64::from(self.size.0), f64::from(self.size.1));

        if at.0 < 0.0 || at.1 < 0.0 || at.0 >= width || at.1 >= height {
            return Err(format!(
                "{}, {} is off the picture, which is {}×{}: use its pixels",
                at.0.round(),
                at.1.round(),
                self.size.0,
                self.size.1
            ));
        }

        Ok(())
    }

    fn to_picture(self, at: (i32, i32)) -> Option<[i32; 2]> {
        let x = (f64::from(at.0 - self.origin.0) * self.scale).round();
        let y = (f64::from(at.1 - self.origin.1) * self.scale).round();
        let inside =
            x >= 0.0 && y >= 0.0 && x < f64::from(self.size.0) && y < f64::from(self.size.1);

        inside.then_some([x as i32, y as i32])
    }

    pub(super) fn to_screen(self, at: (f64, f64)) -> (i32, i32) {
        (
            self.origin.0 + (at.0 / self.scale).round() as i32,
            self.origin.1 + (at.1 / self.scale).round() as i32,
        )
    }
}

#[cfg(test)]
mod tests {
    use super::ShotFrame;

    #[test]
    fn a_close_up_pixel_is_a_screen_point_and_back() {
        let close = ShotFrame {
            origin: (300, 200),
            scale: 3.0,
            size: (300, 150),
        };

        assert_eq!(close.to_screen((150.0, 75.0)), (350, 225));
        assert_eq!(close.to_picture((350, 225)), Some([150, 75]));
        assert_eq!(close.to_picture((299, 225)), None);
        assert!(close.check((300.0, 10.0)).is_err());
        assert!(close.check((299.0, 149.0)).is_ok());
    }
}
