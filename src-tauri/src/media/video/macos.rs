//! AVFoundation, the system's own decoders; each picture made only as big as the sheet needs.

use std::path::Path;

use image::RgbaImage;
use objc2_av_foundation::{AVAssetImageGenerator, AVMediaTypeVideo, AVURLAsset};
use objc2_core_foundation::{CGPoint, CGRect, CGSize};
use objc2_core_graphics::{
    CGBitmapContextCreate, CGColorSpace, CGContext, CGImage, CGImageAlphaInfo,
};
use objc2_core_media::CMTime;
use objc2_foundation::NSURL;

use super::Pictures;

/// Decoding to the exact frame costs more, and a sheet shows moments, not single frames.
const TOLERANCE_SECONDS: f64 = 0.1;
const TIMESCALE: i32 = 600;

fn asset(path: &Path) -> Result<objc2::rc::Retained<AVURLAsset>, String> {
    let path = path.to_str().ok_or("the file's name cannot be read")?;
    let url = NSURL::fileURLWithPath(&objc2_foundation::NSString::from_str(path));

    // SAFETY: a URL asset of a local file, with no options.
    Ok(unsafe { AVURLAsset::URLAssetWithURL_options(&url, None) })
}

/// Size as shown (turned as the file says); `None` when it has no picture the system can read.
pub fn probe(path: &Path) -> Result<Option<Pictures>, String> {
    let asset = asset(path)?;
    // SAFETY: the media type is the system's constant.
    let Some(video) = (unsafe { AVMediaTypeVideo }) else {
        return Ok(None);
    };
    // SAFETY: plain reads of a local asset (they load synchronously).
    #[allow(deprecated)]
    let tracks = unsafe { asset.tracksWithMediaType(video) };
    let Some(track) = tracks.firstObject() else {
        return Ok(None);
    };
    #[allow(deprecated)]
    let duration = unsafe { asset.duration().seconds() };
    let size = unsafe { track.naturalSize() };
    let turn = unsafe { track.preferredTransform() };
    // A quarter turn (a phone held upright) swaps the sides.
    let turned = turn.b.abs() > 0.5 && turn.c.abs() > 0.5;
    let (width, height) = if turned {
        (size.height, size.width)
    } else {
        (size.width, size.height)
    };
    let rate = f64::from(unsafe { track.nominalFrameRate() });

    if width < 1.0 || height < 1.0 {
        return Ok(None);
    }

    Ok(Some(Pictures {
        width: width.round() as u32,
        height: height.round() as u32,
        duration: duration.is_finite().then_some(duration),
        frame_rate: (rate > 0.0).then_some(rate),
    }))
}

/// `times` in seconds; answers the time each was taken.
pub fn frames(path: &Path, times: &[f64], max_side: u32) -> Result<Vec<(f64, RgbaImage)>, String> {
    let asset = asset(path)?;
    // SAFETY: a generator for a local asset, set up as AVFoundation documents.
    let generator = unsafe { AVAssetImageGenerator::assetImageGeneratorWithAsset(&asset) };
    let tolerance = unsafe { CMTime::with_seconds(TOLERANCE_SECONDS, TIMESCALE) };

    unsafe {
        generator.setAppliesPreferredTrackTransform(true);
        generator.setMaximumSize(CGSize {
            width: f64::from(max_side),
            height: f64::from(max_side),
        });
        generator.setRequestedTimeToleranceBefore(tolerance);
        generator.setRequestedTimeToleranceAfter(tolerance);
    }

    let mut pictures = Vec::with_capacity(times.len());

    for &time in times {
        let mut actual = unsafe { CMTime::with_seconds(time, TIMESCALE) };
        // SAFETY: `actual` is a valid place for the time the picture was taken at.
        #[allow(deprecated)]
        let image = unsafe {
            generator.copyCGImageAtTime_actualTime_error(
                CMTime::with_seconds(time, TIMESCALE),
                &mut actual,
            )
        }
        .map_err(|error| {
            format!(
                "the video's picture at {time:.1} s could not be read: {}",
                error.localizedDescription()
            )
        })?;
        let at = unsafe { actual.seconds() };

        pictures.push((if at.is_finite() { at } else { time }, rgba(&image)?));
    }

    Ok(pictures)
}

fn rgba(image: &CGImage) -> Result<RgbaImage, String> {
    let width = CGImage::width(Some(image));
    let height = CGImage::height(Some(image));
    let mut pixels = vec![0u8; width * height * 4];
    let space = CGColorSpace::new_device_rgb().ok_or("no color space to draw the picture in")?;

    // SAFETY: `pixels` has room for `width × height` pixels of four bytes, red first, and outlives the context.
    let context = unsafe {
        CGBitmapContextCreate(
            pixels.as_mut_ptr().cast(),
            width,
            height,
            8,
            width * 4,
            Some(&space),
            CGImageAlphaInfo::PremultipliedLast.0,
        )
    }
    .ok_or("the picture could not be drawn")?;

    CGContext::draw_image(
        Some(&context),
        CGRect {
            origin: CGPoint { x: 0.0, y: 0.0 },
            size: CGSize {
                width: width as f64,
                height: height as f64,
            },
        },
        Some(image),
    );
    drop(context);

    RgbaImage::from_raw(width as u32, height as u32, pixels)
        .ok_or_else(|| "the picture has no pixels".into())
}
