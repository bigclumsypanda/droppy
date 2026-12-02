use base64::prelude::{Engine as _, BASE64_STANDARD};
use image::{imageops::FilterType, DynamicImage, RgbaImage};

use super::{marks, Shot};

/// The library's own 75 smears small colored text (and the numbers drawn on); 85 keeps it sharp at about a third
/// more bytes.
const QUALITY: u8 = 85;

/// Exactly `max_side` when `enlarge`; also answers the scale.
pub fn fit(picture: RgbaImage, max_side: u32, enlarge: bool) -> (DynamicImage, f64) {
    let longest = picture.width().max(picture.height()).max(1);
    let scale = f64::from(max_side) / f64::from(longest);

    if scale >= 1.0 && !enlarge {
        return (DynamicImage::ImageRgba8(picture), 1.0);
    }

    let side = (f64::from(longest) * scale).round() as u32;

    // A sharper filter than a box or triangle keeps small interface text readable.
    (
        DynamicImage::ImageRgba8(picture).resize(side, side, FilterType::CatmullRom),
        scale,
    )
}

/// `rings` in screen points, the picture's corner at `origin`, numbered when several; `pixel` from
/// `marks::for_shrink`.
pub fn ring(
    picture: &mut RgbaImage,
    origin: (i32, i32),
    rings: &[(i32, i32)],
    radius: i32,
    pixel: u32,
) {
    let grow = pixel as i32 / marks::PIXEL as i32;
    let radius = radius * grow.max(1);

    for (index, (x, y)) in rings.iter().enumerate() {
        let center = (x - origin.0, y - origin.1);

        marks::ring(picture, center, radius, (pixel as i32).max(2));

        if rings.len() > 1 {
            marks::label(
                picture,
                center.0 + radius,
                center.1 - radius - 4 * pixel as i32,
                index + 1,
                pixel,
            );
        }
    }
}

pub fn jpeg(picture: DynamicImage) -> Result<Shot, String> {
    let mut bytes = Vec::new();

    image::codecs::jpeg::JpegEncoder::new_with_quality(&mut bytes, QUALITY)
        .encode_image(&picture.to_rgb8())
        .map_err(|error| error.to_string())?;

    Ok(Shot {
        data: BASE64_STANDARD.encode(bytes),
        width: picture.width(),
        height: picture.height(),
        frame: None,
    })
}
