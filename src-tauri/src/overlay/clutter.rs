//! Brightness edges (|dx| + |dy|) per cell, summed in an integral image so the mean under any rectangle costs four
//! lookups. Text and borders have many edges; Droppy prefers to stand where there are few.

use image::{imageops, RgbaImage};

const CELL: u32 = 8;
/// A mean edge strength this high (of 255) counts as fully busy.
const BUSY: f64 = 40.0;

#[derive(Debug, Clone)]
pub struct Clutter {
    origin: (i32, i32),
    /// Sideways and down: the picture may not divide evenly.
    cell: (f64, f64),
    columns: usize,
    rows: usize,
    /// Integral image of edge strength, `(columns + 1) × (rows + 1)`.
    sums: Vec<f64>,
}

impl Clutter {
    pub fn of(picture: &RgbaImage, origin: (i32, i32)) -> Self {
        let columns = (picture.width() / CELL).max(2);
        let rows = (picture.height() / CELL).max(2);
        let small = imageops::thumbnail(picture, columns, rows);
        let luma: Vec<f64> = small
            .pixels()
            .map(|pixel| {
                let [red, green, blue, _] = pixel.0;

                0.299 * f64::from(red) + 0.587 * f64::from(green) + 0.114 * f64::from(blue)
            })
            .collect();
        let (columns, rows) = (columns as usize, rows as usize);
        let at = |x: usize, y: usize| luma[y * columns + x];
        let mut sums = vec![0.0; (columns + 1) * (rows + 1)];

        for y in 0..rows {
            for x in 0..columns {
                let dx = (at((x + 1).min(columns - 1), y) - at(x.saturating_sub(1), y)).abs();
                let dy = (at(x, (y + 1).min(rows - 1)) - at(x, y.saturating_sub(1))).abs();
                let index = (y + 1) * (columns + 1) + x + 1;

                sums[index] = dx + dy + sums[index - 1] + sums[index - columns - 1]
                    - sums[index - columns - 2];
            }
        }

        Clutter {
            origin,
            cell: (
                f64::from(picture.width()) / columns as f64,
                f64::from(picture.height()) / rows as f64,
            ),
            columns,
            rows,
            sums,
        }
    }

    /// Screen pixels; 0 quiet to 1 busy; None off the picture.
    pub fn under(&self, (x, y, width, height): (i32, i32, i32, i32)) -> Option<f64> {
        let cell = |value: i32, origin: i32, size: f64, cells: usize| {
            (((value - origin) as f64 / size).floor().max(0.0) as usize).min(cells)
        };
        let left = cell(x, self.origin.0, self.cell.0, self.columns);
        let right = cell(x + width, self.origin.0, self.cell.0, self.columns);
        let top = cell(y, self.origin.1, self.cell.1, self.rows);
        let bottom = cell(y + height, self.origin.1, self.cell.1, self.rows);

        if right <= left || bottom <= top {
            return None;
        }

        let stride = self.columns + 1;
        let sum = self.sums[bottom * stride + right]
            - self.sums[top * stride + right]
            - self.sums[bottom * stride + left]
            + self.sums[top * stride + left];
        let mean = sum / ((right - left) * (bottom - top)) as f64;

        Some((mean / BUSY).min(1.0))
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use image::Rgba;

    #[test]
    fn stripes_are_busy_and_a_blank_panel_is_quiet() {
        let mut picture = RgbaImage::from_pixel(400, 200, Rgba([240, 240, 240, 255]));

        // The left half holds "text": thin dark stripes.
        for x in (0..200).step_by(24) {
            for y in 0..200 {
                for dx in 0..12 {
                    picture.put_pixel(x + dx, y, Rgba([20, 20, 20, 255]));
                }
            }
        }

        let map = Clutter::of(&picture, (100, 50));
        let text = map.under((110, 60, 160, 120)).expect("on the picture");
        let blank = map.under((330, 60, 160, 120)).expect("on the picture");

        assert!(text > 0.5, "text {text}");
        assert!(blank < 0.05, "blank {blank}");
        assert!(map.under((2000, 2000, 50, 50)).is_none());
    }
}
