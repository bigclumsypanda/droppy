//! The whole screen under the pointer, scaled down, with a print coarse enough (`PRINT`² brightness cells) to tell a
//! changed screen from the same one without sending the picture anywhere.

use base64::prelude::{Engine as _, BASE64_STANDARD};
use image::{imageops::FilterType, DynamicImage};
use serde::Serialize;

const PRINT: u32 = 16;
/// A glance only needs to be understood, not read closely: a lighter JPEG than a shot's.
const QUALITY: u8 = 70;

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Glance {
    pub data: String,
    pub width: u32,
    pub height: u32,
    /// Row by row.
    pub print: Vec<u8>,
    pub front: Option<String>,
}

pub fn take(pointer: (i32, i32), front: Option<String>, max_side: u32) -> Result<Glance, String> {
    let monitor =
        xcap::Monitor::from_point(pointer.0, pointer.1).map_err(|error| error.to_string())?;
    let picture =
        DynamicImage::ImageRgba8(monitor.capture_image().map_err(|error| error.to_string())?);
    let print = picture
        .resize_exact(PRINT, PRINT, FilterType::Triangle)
        .to_luma8()
        .into_raw();
    let small = if picture.width().max(picture.height()) > max_side {
        picture.resize(max_side, max_side, FilterType::CatmullRom)
    } else {
        picture
    };

    let mut jpeg = Vec::new();
    image::codecs::jpeg::JpegEncoder::new_with_quality(&mut jpeg, QUALITY)
        .encode_image(&small.to_rgb8())
        .map_err(|error| error.to_string())?;

    Ok(Glance {
        data: BASE64_STANDARD.encode(jpeg),
        width: small.width(),
        height: small.height(),
        print,
        front,
    })
}
