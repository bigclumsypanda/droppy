//! The bar and Droppy are kept out of screen captures (`overlay::window_style`), so the picture shows what was under
//! them.

use serde::Serialize;

/// Base64 JPEG.
#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ScreenShot {
    pub data: String,
    pub width: u32,
    pub height: u32,
}

/// The user reads text off it: a JPEG close to the screen.
#[cfg(any(target_os = "windows", target_os = "macos"))]
const QUALITY: u8 = 88;

/// Physical pixels of the desktop; at the screen's own resolution.
#[cfg(any(target_os = "windows", target_os = "macos"))]
pub fn screen_at(point: (i32, i32)) -> Result<ScreenShot, String> {
    use base64::prelude::{Engine as _, BASE64_STANDARD};

    let monitor = xcap::Monitor::from_point(point.0, point.1).map_err(|error| error.to_string())?;
    let picture = image::DynamicImage::ImageRgba8(
        monitor.capture_image().map_err(|error| error.to_string())?,
    );
    let mut jpeg = Vec::new();

    image::codecs::jpeg::JpegEncoder::new_with_quality(&mut jpeg, QUALITY)
        .encode_image(&picture.to_rgb8())
        .map_err(|error| error.to_string())?;

    Ok(ScreenShot {
        data: BASE64_STANDARD.encode(jpeg),
        width: picture.width(),
        height: picture.height(),
    })
}

#[cfg(not(any(target_os = "windows", target_os = "macos")))]
pub fn screen_at(_point: (i32, i32)) -> Result<ScreenShot, String> {
    Err("a picture of the screen is not supported on this system yet".into())
}
