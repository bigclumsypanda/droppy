//! None of these moves the pointer's frame.

use std::time::Duration;

use enigo::Mouse;

use super::super::frames;
use super::super::reach::{capture, pick};
use super::super::{marks, pictures};
use super::super::{Bounds, Shot, WindowInfo};
use super::{Hands, ShotFrame, RING_RADIUS};

impl Hands {
    /// `region` (left, top, right, bottom in the last picture's pixels) taken again at screen resolution and enlarged to
    /// `max_side`, clean. The pointer takes its pixels when asked (`zoomed`) until the next close-up or asked-for picture.
    pub fn zoom(&mut self, region: [f64; 4], max_side: u32) -> Result<Shot, String> {
        let frame = self
            .shot
            .ok_or("take a screen_shot first: a region is in its pixels")?;
        let [left, top, right, bottom] = region;
        let (x0, y0) = frame.to_screen((left.min(right), top.min(bottom)));
        let (x1, y1) = frame.to_screen((left.max(right), top.max(bottom)));
        let bounds = Bounds {
            x: x0,
            y: y0,
            width: (x1 - x0).max(1),
            height: (y1 - y0).max(1),
        };

        if let Some(window) = self.window.clone() {
            let _ = self.in_front(&window)?;
        }

        let (picture, origin) = capture(&bounds)?;
        let screen = (picture.width(), picture.height());
        let (close, scale) = pictures::fit(picture, max_side, true);
        let close_frame = ShotFrame {
            origin,
            scale,
            size: (close.width(), close.height()),
        };
        let mut shot = pictures::jpeg(close)?;
        let handle = self.window.as_ref().map(|window| window.handle);

        shot.frame = Some(self.info(close_frame, screen, handle, false));
        self.zoom = Some(close_frame);

        Ok(shot)
    }

    /// After an action aimed in it, ringed where the pointer acted, at the size it had.
    pub(super) fn close_again(&mut self, rings: &[(i32, i32)]) -> Result<Option<Shot>, String> {
        let Some(close) = self.zoom else {
            return Ok(None);
        };
        let bounds = Bounds {
            x: close.origin.0,
            y: close.origin.1,
            width: ((f64::from(close.size.0) / close.scale).round() as i32).max(1),
            height: ((f64::from(close.size.1) / close.scale).round() as i32).max(1),
        };
        let (mut picture, origin) = capture(&bounds)?;
        let screen = (picture.width(), picture.height());

        pictures::ring(&mut picture, origin, rings, RING_RADIUS, marks::PIXEL);

        let (again, scale) = pictures::fit(picture, close.size.0.max(close.size.1), true);
        let frame = ShotFrame {
            origin,
            scale,
            size: (again.width(), again.height()),
        };
        let mut shot = pictures::jpeg(again)?;
        let handle = self.window.as_ref().map(|window| window.handle);
        let mut info = self.info(frame, screen, handle, false);

        info.close_up = true;
        shot.frame = Some(info);
        self.zoom = Some(frame);

        Ok(Some(shot))
    }

    /// Its pixels are not the pointer's: the last picture stays the one `pointer` takes.
    pub fn frames(
        &mut self,
        which: Option<&str>,
        count: u32,
        every: Duration,
        max_side: u32,
    ) -> Result<frames::Sheet, String> {
        let window = self.chosen(which)?;
        let window = self.in_front(&window)?;

        frames::take(count, every, max_side, || capture(&window.bounds))
    }

    /// Nothing is brought forward (observer mode's storyboard).
    pub fn glance_frames(
        &mut self,
        count: u32,
        every: Duration,
        max_side: u32,
    ) -> Result<frames::Sheet, String> {
        let pointer = self
            .input()?
            .location()
            .map_err(|error| error.to_string())?;
        let monitor =
            xcap::Monitor::from_point(pointer.0, pointer.1).map_err(|error| error.to_string())?;

        frames::take(count, every, max_side, || {
            monitor
                .capture_image()
                .map(|picture| (picture, (0, 0)))
                .map_err(|error| error.to_string())
        })
    }

    /// A picture not on the screen (a video's frame).
    pub fn read_picture(&mut self, picture: &image::RgbaImage) -> Result<Vec<String>, String> {
        let words = self.platform.read_text(picture, (0, 0))?;
        let mut lines: Vec<(usize, String)> = Vec::new();

        for word in words {
            match lines.last_mut() {
                Some((line, text)) if *line == word.line => {
                    text.push(' ');
                    text.push_str(&word.text);
                }
                _ => lines.push((word.line, word.text)),
            }
        }

        Ok(lines.into_iter().map(|(_, text)| text).collect())
    }

    pub(super) fn chosen(&mut self, which: Option<&str>) -> Result<WindowInfo, String> {
        match which {
            Some(which) => pick(&self.platform.windows()?, Some(which)),
            None => match self.window.clone() {
                Some(window) => Ok(window),
                None => pick(&self.platform.windows()?, None),
            },
        }
    }
}
