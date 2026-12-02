//! Set-of-mark: a box and a number tag on each numbered thing, so a model acts by number, not by pixels.

use std::collections::HashMap;

use image::{Rgba, RgbaImage};

use super::Target;

/// 3×5 grid, one row per three bits.
const DIGITS: [[u8; 5]; 10] = [
    [0b111, 0b101, 0b101, 0b101, 0b111],
    [0b010, 0b110, 0b010, 0b010, 0b111],
    [0b111, 0b001, 0b111, 0b100, 0b111],
    [0b111, 0b001, 0b111, 0b001, 0b111],
    [0b101, 0b101, 0b111, 0b001, 0b001],
    [0b111, 0b100, 0b111, 0b001, 0b111],
    [0b111, 0b100, 0b111, 0b101, 0b111],
    [0b111, 0b001, 0b010, 0b010, 0b010],
    [0b111, 0b101, 0b111, 0b101, 0b111],
    [0b111, 0b101, 0b111, 0b001, 0b111],
];

/// One dot of the 3×5 font, in picture pixels at its own size; a picture that will be shrunk gets bigger dots
/// (`for_shrink`).
pub const PIXEL: u32 = 2;
const BOX: Rgba<u8> = Rgba([236, 72, 153, 255]);
const TAG: Rgba<u8> = Rgba([190, 24, 93, 255]);
const INK: Rgba<u8> = Rgba([255, 255, 255, 255]);
/// Bright on light and dark alike, hollow so the thing under it still shows.
const RING: Rgba<u8> = Rgba([34, 211, 238, 255]);
const RING_EDGE: Rgba<u8> = Rgba([8, 47, 73, 255]);

/// `shrink` 0..1: as big on the shrunk picture as `PIXEL` is at its own size, so numbers stay readable on a big
/// window's picture.
pub fn for_shrink(shrink: f64) -> u32 {
    ((f64::from(PIXEL) / shrink.clamp(0.05, 1.0)).round() as u32).max(PIXEL)
}

/// `origin`: the picture's top-left corner on the screen; outline half as thick as `pixel`.
pub fn draw(
    picture: &mut RgbaImage,
    origin: (i32, i32),
    targets: &HashMap<usize, Target>,
    pixel: u32,
) {
    for (number, target) in targets {
        let bounds = target.bounds();
        let left = bounds.x - origin.0;
        let top = bounds.y - origin.1;

        if left + bounds.width < 0
            || top + bounds.height < 0
            || left >= picture.width() as i32
            || top >= picture.height() as i32
        {
            continue;
        }

        outline(
            picture,
            (left, top, bounds.width, bounds.height),
            (pixel / 2).max(1) as i32,
        );
        tag(picture, left, top, *number, pixel);
    }
}

fn outline(
    picture: &mut RgbaImage,
    (left, top, width, height): (i32, i32, i32, i32),
    thickness: i32,
) {
    for line in 0..thickness {
        for x in left..left + width {
            put(picture, x, top + line, BOX);
            put(picture, x, top + height - 1 - line, BOX);
        }

        for y in top..top + height {
            put(picture, left + line, y, BOX);
            put(picture, left + width - 1 - line, y, BOX);
        }
    }
}

pub fn label(picture: &mut RgbaImage, left: i32, top: i32, number: usize, pixel: u32) {
    tag(picture, left, top, number, pixel);
}

/// A dark edge outside a bright one, each `edge` pixels wide.
pub fn ring(picture: &mut RgbaImage, center: (i32, i32), radius: i32, edge: i32) {
    let inner = (radius - edge).pow(2);
    let outer = (radius + edge).pow(2);
    let bright = radius.pow(2);

    for dy in -radius - edge..=radius + edge {
        for dx in -radius - edge..=radius + edge {
            let distance = dx * dx + dy * dy;

            if distance >= inner && distance <= outer {
                let color = if distance <= bright { RING } else { RING_EDGE };

                put(picture, center.0 + dx, center.1 + dy, color);
            }
        }
    }
}

fn tag(picture: &mut RgbaImage, left: i32, top: i32, number: usize, pixel: u32) {
    let digits: Vec<usize> = number
        .to_string()
        .bytes()
        .map(|byte| usize::from(byte - b'0'))
        .collect();
    let width = (digits.len() as u32 * 4 + 1) * pixel;
    let height = 7 * pixel;

    for y in 0..height as i32 {
        for x in 0..width as i32 {
            put(picture, left + x, top + y, TAG);
        }
    }

    for (place, digit) in digits.iter().enumerate() {
        for (row, bits) in DIGITS[*digit].iter().enumerate() {
            for column in 0..3u32 {
                if bits & (0b100 >> column) == 0 {
                    continue;
                }

                for dy in 0..pixel {
                    for dx in 0..pixel {
                        let x = left + ((place as u32 * 4 + 1 + column) * pixel + dx) as i32;
                        let y = top + ((row as u32 + 1) * pixel + dy) as i32;
                        put(picture, x, y, INK);
                    }
                }
            }
        }
    }
}

fn put(picture: &mut RgbaImage, x: i32, y: i32, color: Rgba<u8>) {
    if x >= 0 && y >= 0 && (x as u32) < picture.width() && (y as u32) < picture.height() {
        picture.put_pixel(x as u32, y as u32, color);
    }
}
