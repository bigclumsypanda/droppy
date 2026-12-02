//! Observer mode's recording: the screen under the pointer a few times a second, also while Droppy speaks and
//! thinks, so it is never blind between looks. Only frames that differ from the one kept before are kept (a still
//! screen costs nothing), the latest `cap`; each look takes what was kept since the last, on one sheet.

use std::collections::VecDeque;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};

use image::{imageops, imageops::FilterType, RgbaImage};
use serde::Serialize;

use super::frames::{Sheet, Tiles};
use super::settle;

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Recorded {
    /// `times` in milliseconds after the first frame.
    pub sheet: Sheet,
    /// Milliseconds.
    pub newest_ago: u32,
    /// Changed frames that fell out before this look (only the latest are kept).
    pub dropped: u32,
}

#[derive(Default)]
pub struct Recorder {
    running: Mutex<Option<Arc<AtomicBool>>>,
    kept: Arc<Mutex<Kept>>,
}

#[derive(Default)]
struct Kept {
    frames: VecDeque<(Instant, RgbaImage)>,
    last: Option<Vec<u8>>,
    /// Same as the one kept before them, since the last look.
    skipped: u32,
    dropped: u32,
}

impl Recorder {
    /// A recording already going stops first.
    pub fn start<P>(&self, every: Duration, side: u32, cap: usize, pointer: P)
    where
        P: Fn() -> Option<(i32, i32)> + Send + 'static,
    {
        self.stop();

        let stop = Arc::new(AtomicBool::new(false));
        let kept = Arc::clone(&self.kept);

        if let Ok(mut running) = self.running.lock() {
            *running = Some(Arc::clone(&stop));
        }

        std::thread::Builder::new()
            .name("droppy-recorder".into())
            .spawn(move || {
                while !stop.load(Ordering::Relaxed) {
                    let started = Instant::now();

                    if let Some(frame) = pointer().and_then(|at| capture(at, side)) {
                        if let Ok(mut kept) = kept.lock() {
                            kept.add(frame, cap);
                        }
                    }

                    std::thread::sleep(every.saturating_sub(started.elapsed()));
                }
            })
            .ok();
    }

    /// None when the screen did not change. The recording goes on.
    pub fn take(&self, max_side: u32) -> Result<Option<Recorded>, String> {
        let (frames, skipped, dropped) = match self.kept.lock() {
            Ok(mut kept) => {
                let frames: Vec<_> = kept.frames.drain(..).collect();

                (
                    frames,
                    std::mem::take(&mut kept.skipped),
                    std::mem::take(&mut kept.dropped),
                )
            }
            Err(_) => return Ok(None),
        };

        let (Some((first, _)), Some((newest, _))) = (frames.first(), frames.last()) else {
            return Ok(None);
        };
        let (first, newest) = (*first, *newest);
        let mut tiles = Tiles::new(frames.len() as u32, max_side);
        let mut times = Vec::new();

        for (at, picture) in &frames {
            if tiles.add(picture) {
                times.push(at.duration_since(first).as_millis() as u32);
            }
        }

        let laid = tiles.lay_out()?;

        Ok(Some(Recorded {
            sheet: Sheet {
                data: laid.data,
                width: laid.width,
                height: laid.height,
                columns: laid.columns,
                rows: laid.rows,
                times,
                skipped,
            },
            newest_ago: newest.elapsed().as_millis() as u32,
            dropped,
        }))
    }

    pub fn stop(&self) {
        if let Some(stop) = self
            .running
            .lock()
            .ok()
            .and_then(|mut running| running.take())
        {
            stop.store(true, Ordering::Relaxed);
        }

        if let Ok(mut kept) = self.kept.lock() {
            *kept = Kept::default();
        }
    }
}

impl Kept {
    /// Past `cap`, the oldest goes.
    fn add(&mut self, frame: RgbaImage, cap: usize) {
        let print = settle::print(&frame);

        if self
            .last
            .as_ref()
            .is_some_and(|last| !settle::differs(last, &print))
        {
            self.skipped += 1;

            return;
        }

        self.last = Some(print);
        self.frames.push_back((Instant::now(), frame));

        while self.frames.len() > cap.max(1) {
            self.frames.pop_front();
            self.dropped += 1;
        }
    }
}

fn capture(at: (i32, i32), side: u32) -> Option<RgbaImage> {
    let picture = xcap::Monitor::from_point(at.0, at.1)
        .ok()?
        .capture_image()
        .ok()?;
    let (width, height) = picture.dimensions();
    let factor = (f64::from(side) / f64::from(width.max(height))).min(1.0);

    if factor >= 1.0 {
        return Some(picture);
    }

    Some(imageops::resize(
        &picture,
        ((f64::from(width) * factor) as u32).max(1),
        ((f64::from(height) * factor) as u32).max(1),
        FilterType::Triangle,
    ))
}

#[cfg(test)]
mod tests {
    use super::*;

    fn frame(level: u8) -> RgbaImage {
        RgbaImage::from_pixel(64, 36, image::Rgba([level, level, level, 255]))
    }

    #[test]
    fn a_still_screen_keeps_one_frame_and_a_busy_one_the_latest() {
        let mut kept = Kept::default();

        for _ in 0..5 {
            kept.add(frame(20), 3);
        }

        assert_eq!((kept.frames.len(), kept.skipped), (1, 4));

        for level in [60, 100, 140, 180] {
            kept.add(frame(level), 3);
        }

        assert_eq!((kept.frames.len(), kept.dropped), (3, 2));
    }

    #[test]
    fn a_look_takes_what_was_kept_and_the_next_finds_nothing_new() {
        let recorder = Recorder::default();

        if let Ok(mut kept) = recorder.kept.lock() {
            kept.add(frame(30), 8);
            kept.add(frame(200), 8);
        }

        let taken = recorder.take(600).expect("a sheet").expect("frames");

        assert_eq!(taken.sheet.times.len(), 2);
        assert!(recorder.take(600).expect("a look").is_none());
    }
}
