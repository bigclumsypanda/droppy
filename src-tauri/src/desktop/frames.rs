//! Frames of a window on one sheet, each numbered on a strip above it (never over the picture), so a model that sees
//! single pictures can follow what moves. A frame the same as the one kept before it is left out.

use std::time::{Duration, Instant};

use base64::prelude::{Engine as _, BASE64_STANDARD};
use image::{imageops, imageops::FilterType, Rgba, RgbaImage};
use serde::Serialize;

use super::marks;
use super::settle::{self, Frame};

const GAP: u32 = 4;
const STRIP: u32 = 7 * marks::PIXEL + 2;
const BACKGROUND: Rgba<u8> = Rgba([24, 24, 27, 255]);
/// The sheet is looked at as a whole: a JPEG a little lighter than a shot's.
const QUALITY: u8 = 80;

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Sheet {
    pub data: String,
    pub width: u32,
    pub height: u32,
    pub columns: u32,
    pub rows: u32,
    /// Milliseconds after the first frame.
    pub times: Vec<u32>,
    pub skipped: u32,
}

/// As square as it goes, filled row by row.
pub fn layout(count: u32) -> (u32, u32) {
    let count = count.max(1);
    let columns = (f64::from(count).sqrt().ceil() as u32).max(1);

    (columns, count.div_ceil(columns))
}

pub fn scale(size: (u32, u32), columns: u32, rows: u32, max_side: u32) -> f64 {
    let room = |frames: u32, side: u32, strip: u32| {
        f64::from(
            max_side
                .saturating_sub(GAP * (frames - 1) + strip * frames)
                .max(1),
        ) / f64::from(frames * side.max(1))
    };

    room(columns, size.0, 0)
        .min(room(rows, size.1, STRIP))
        .min(1.0)
}

/// As fast as frames can be taken when that is sooner than `every`.
pub fn take<F>(count: u32, every: Duration, max_side: u32, mut capture: F) -> Result<Sheet, String>
where
    F: FnMut() -> Result<Frame, String>,
{
    let start = Instant::now();
    let mut tiles = Tiles::new(count, max_side);
    let mut times = Vec::new();

    for index in 0..count {
        let due = every * index;
        let now = start.elapsed();

        if due > now {
            std::thread::sleep(due - now);
        }

        let at = start.elapsed().as_millis() as u32;
        let (picture, _) = capture()?;

        if tiles.add(&picture) {
            times.push(at);
        }
    }

    let skipped = tiles.skipped;
    let laid = tiles.lay_out()?;

    Ok(Sheet {
        data: laid.data,
        width: laid.width,
        height: laid.height,
        columns: laid.columns,
        rows: laid.rows,
        times,
        skipped,
    })
}

pub struct Tiles {
    columns: u32,
    rows: u32,
    max_side: u32,
    tiles: Vec<RgbaImage>,
    last: Option<Vec<u8>>,
    pub skipped: u32,
}

pub struct Laid {
    pub data: String,
    pub width: u32,
    pub height: u32,
    pub columns: u32,
    pub rows: u32,
}

impl Tiles {
    pub fn new(count: u32, max_side: u32) -> Self {
        let (columns, rows) = layout(count);

        Self {
            columns,
            rows,
            max_side,
            tiles: Vec::new(),
            last: None,
            skipped: 0,
        }
    }

    pub fn add(&mut self, picture: &RgbaImage) -> bool {
        let print = settle::print(picture);

        if self
            .last
            .as_ref()
            .is_some_and(|last| !settle::differs(last, &print))
        {
            self.skipped += 1;

            return false;
        }

        self.last = Some(print);
        let factor = scale(picture.dimensions(), self.columns, self.rows, self.max_side);
        // Rounded down: the sheet stays within its longest side.
        let width = ((f64::from(picture.width()) * factor).floor() as u32).max(1);
        let height = ((f64::from(picture.height()) * factor).floor() as u32).max(1);

        // Shrunk at once: a few dozen whole frames would hold hundreds of megabytes.
        self.tiles.push(imageops::resize(
            picture,
            width,
            height,
            FilterType::Triangle,
        ));

        true
    }

    pub fn lay_out(self) -> Result<Laid, String> {
        let (columns, rows) = layout(self.tiles.len() as u32);
        let (tile_width, tile_height) = self.tiles.first().map_or((1, 1), RgbaImage::dimensions);
        let mut sheet = RgbaImage::from_pixel(
            columns * tile_width + GAP * (columns - 1),
            rows * (tile_height + STRIP) + GAP * (rows - 1),
            BACKGROUND,
        );

        for (index, tile) in self.tiles.iter().enumerate() {
            let index = index as u32;
            let left = (index % columns) * (tile_width + GAP);
            let top = (index / columns) * (tile_height + STRIP + GAP);

            marks::label(
                &mut sheet,
                left as i32,
                top as i32 + 1,
                index as usize + 1,
                marks::PIXEL,
            );
            imageops::overlay(&mut sheet, tile, i64::from(left), i64::from(top + STRIP));
        }

        let (width, height) = sheet.dimensions();
        let mut jpeg = Vec::new();
        image::codecs::jpeg::JpegEncoder::new_with_quality(&mut jpeg, QUALITY)
            .encode_image(&image::DynamicImage::ImageRgba8(sheet).to_rgb8())
            .map_err(|error| error.to_string())?;

        Ok(Laid {
            data: BASE64_STANDARD.encode(jpeg),
            width,
            height,
            columns,
            rows,
        })
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn frames_go_on_a_sheet_as_square_as_it_goes() {
        assert_eq!(layout(1), (1, 1));
        assert_eq!(layout(4), (2, 2));
        assert_eq!(layout(6), (3, 2));
        assert_eq!(layout(10), (4, 3));
    }

    #[test]
    fn the_sheet_fits_its_longest_side_and_numbers_every_frame() {
        let mut level = 0u8;
        let sheet = take(6, Duration::from_millis(5), 600, || {
            level = level.wrapping_add(30);

            Ok((
                RgbaImage::from_pixel(800, 450, Rgba([level, 0, 0, 255])),
                (0, 0),
            ))
        })
        .expect("a sheet");

        assert_eq!((sheet.columns, sheet.rows), (3, 2));
        assert!(sheet.width <= 600 && sheet.height <= 600);
        let tall = take(4, Duration::from_millis(1), 600, || {
            level = level.wrapping_add(30);

            Ok((
                RgbaImage::from_pixel(300, 900, Rgba([level, 0, 0, 255])),
                (0, 0),
            ))
        })
        .expect("a sheet");

        assert!(tall.height <= 600, "{}", tall.height);
        assert_eq!(sheet.times.len(), 6);
        assert_eq!(sheet.skipped, 0);
        assert!(sheet.times.windows(2).all(|pair| pair[1] >= pair[0]));
    }

    #[test]
    fn frames_the_same_as_the_one_before_are_left_out() {
        let mut taken = 0u8;
        let sheet = take(6, Duration::from_millis(1), 600, || {
            taken += 1;
            let level = if taken >= 4 { 200 } else { 20 };

            Ok((
                RgbaImage::from_pixel(320, 180, Rgba([level, level, level, 255])),
                (0, 0),
            ))
        })
        .expect("a sheet");

        assert_eq!(sheet.times.len(), 2);
        assert_eq!(sheet.skipped, 4);
        assert_eq!((sheet.columns, sheet.rows), (2, 1));
    }
}
