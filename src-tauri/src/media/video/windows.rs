//! Media Foundation's source reader, the system's own decoders, its video processing turning each frame into 32-bit
//! RGB.

use std::path::Path;

use image::{imageops, imageops::FilterType, RgbaImage};
use windows::core::{GUID, HSTRING};
use windows::Win32::Media::MediaFoundation::{
    IMF2DBuffer, IMFAttributes, IMFMediaType, IMFSample, IMFSourceReader, MFCreateAttributes,
    MFCreateMediaType, MFCreateSourceReaderFromURL, MFMediaType_Video, MFShutdown, MFStartup,
    MFVideoFormat_RGB32, MFSTARTUP_LITE, MF_MT_FRAME_RATE, MF_MT_FRAME_SIZE, MF_MT_MAJOR_TYPE,
    MF_MT_SUBTYPE, MF_PD_DURATION, MF_SOURCE_READERF_ENDOFSTREAM, MF_SOURCE_READER_ALL_STREAMS,
    MF_SOURCE_READER_ENABLE_VIDEO_PROCESSING, MF_SOURCE_READER_FIRST_VIDEO_STREAM,
    MF_SOURCE_READER_MEDIASOURCE, MF_VERSION,
};
use windows::Win32::System::Com::StructuredStorage::PROPVARIANT;
use windows::Win32::System::Com::{CoInitializeEx, CoUninitialize, COINIT_MULTITHREADED};

use super::Pictures;

/// Media Foundation counts time in 100-nanosecond units.
const UNITS_PER_SECOND: f64 = 10_000_000.0;
/// A frame this close before the time asked is taken as it.
const TOLERANCE_SECONDS: f64 = 0.1;
/// Before giving up on reaching the time (a long stretch between key frames).
const MAX_FRAMES_AFTER_SEEK: usize = 600;

/// Media Foundation set up on this thread for as long as it lives.
struct Session {
    com: bool,
}

impl Session {
    fn start() -> Result<Self, String> {
        // SAFETY: COM and Media Foundation are started on this thread and ended by `drop`, in reverse order.
        let com = unsafe { CoInitializeEx(None, COINIT_MULTITHREADED) }.is_ok();

        unsafe { MFStartup(MF_VERSION, MFSTARTUP_LITE) }
            .map_err(|error| format!("Media Foundation could not start: {error}"))?;

        Ok(Self { com })
    }
}

impl Drop for Session {
    fn drop(&mut self) {
        // SAFETY: started by `start` on this thread.
        unsafe {
            let _ = MFShutdown();

            if self.com {
                CoUninitialize();
            }
        }
    }
}

const FIRST_VIDEO: u32 = MF_SOURCE_READER_FIRST_VIDEO_STREAM.0 as u32;

/// The file's first video stream, its frames as 32-bit RGB.
fn reader(path: &Path) -> Result<IMFSourceReader, String> {
    let url = HSTRING::from(path.as_os_str());
    let mut attributes: Option<IMFAttributes> = None;

    // SAFETY: attributes and media types made and set as Media Foundation documents them.
    unsafe {
        MFCreateAttributes(&mut attributes, 1).map_err(|error| error.to_string())?;
        let attributes = attributes.ok_or("no attributes")?;
        attributes
            .SetUINT32(&MF_SOURCE_READER_ENABLE_VIDEO_PROCESSING, 1)
            .map_err(|error| error.to_string())?;
        let reader = MFCreateSourceReaderFromURL(&url, &attributes)
            .map_err(|error| format!("the video could not be opened: {error}"))?;
        let _ = reader.SetStreamSelection(MF_SOURCE_READER_ALL_STREAMS.0 as u32, false);
        reader
            .SetStreamSelection(FIRST_VIDEO, true)
            .map_err(|_| "this file has no pictures".to_string())?;
        let wanted: IMFMediaType = MFCreateMediaType().map_err(|error| error.to_string())?;
        wanted
            .SetGUID(&MF_MT_MAJOR_TYPE, &MFMediaType_Video)
            .map_err(|error| error.to_string())?;
        wanted
            .SetGUID(&MF_MT_SUBTYPE, &MFVideoFormat_RGB32)
            .map_err(|error| error.to_string())?;
        reader
            .SetCurrentMediaType(FIRST_VIDEO, None, &wanted)
            .map_err(|error| format!("the system cannot decode this video's pictures: {error}"))?;

        Ok(reader)
    }
}

/// A size or a rate.
fn halves(value: u64) -> (u32, u32) {
    ((value >> 32) as u32, value as u32)
}

fn size_and_rate(reader: &IMFSourceReader) -> Result<((u32, u32), Option<f64>), String> {
    // SAFETY: the reader's current type, read as documented.
    unsafe {
        let current = reader
            .GetCurrentMediaType(FIRST_VIDEO)
            .map_err(|error| error.to_string())?;
        let size = halves(
            current
                .GetUINT64(&MF_MT_FRAME_SIZE)
                .map_err(|error| error.to_string())?,
        );
        let rate = current
            .GetUINT64(&MF_MT_FRAME_RATE)
            .ok()
            .map(halves)
            .filter(|(_, denominator)| *denominator > 0)
            .map(|(numerator, denominator)| f64::from(numerator) / f64::from(denominator));

        Ok((size, rate))
    }
}

/// `None` when it has no picture the system can read.
pub fn probe(path: &Path) -> Result<Option<Pictures>, String> {
    let _session = Session::start()?;
    let Ok(reader) = reader(path) else {
        return Ok(None);
    };
    let ((width, height), frame_rate) = size_and_rate(&reader)?;
    // SAFETY: the source's duration attribute, a 64-bit count of 100 ns units.
    let duration = unsafe {
        reader.GetPresentationAttribute(MF_SOURCE_READER_MEDIASOURCE.0 as u32, &MF_PD_DURATION)
    }
    .ok()
    .and_then(|value| u64::try_from(&value).ok())
    .map(|units| units as f64 / UNITS_PER_SECOND);

    if width == 0 || height == 0 {
        return Ok(None);
    }

    Ok(Some(Pictures {
        width,
        height,
        duration,
        frame_rate,
    }))
}

/// `times` in seconds; answers the time each was taken.
pub fn frames(path: &Path, times: &[f64], max_side: u32) -> Result<Vec<(f64, RgbaImage)>, String> {
    let _session = Session::start()?;
    let reader = reader(path)?;
    let ((width, height), _) = size_and_rate(&reader)?;
    let mut pictures = Vec::with_capacity(times.len());

    for &time in times {
        let position = PROPVARIANT::from((time * UNITS_PER_SECOND) as i64);

        // SAFETY: a seek by time (the null format), then frames read until the time is reached.
        unsafe { reader.SetCurrentPosition(&GUID::zeroed(), &position) }
            .map_err(|error| format!("the video could not be sought to {time:.1} s: {error}"))?;

        let mut kept: Option<(f64, IMFSample)> = None;

        for _ in 0..MAX_FRAMES_AFTER_SEEK {
            let mut flags = 0u32;
            let mut stamp = 0i64;
            let mut sample: Option<IMFSample> = None;

            // SAFETY: the out parameters are valid for the call.
            unsafe {
                reader.ReadSample(
                    FIRST_VIDEO,
                    0,
                    None,
                    Some(&mut flags),
                    Some(&mut stamp),
                    Some(&mut sample),
                )
            }
            .map_err(|error| format!("the video's pictures stopped decoding: {error}"))?;

            if let Some(sample) = sample {
                let at = stamp as f64 / UNITS_PER_SECOND;
                let reached = at + TOLERANCE_SECONDS >= time;
                kept = Some((at, sample));

                if reached {
                    break;
                }
            }

            if flags & MF_SOURCE_READERF_ENDOFSTREAM.0 as u32 != 0 {
                break;
            }
        }

        let (at, sample) =
            kept.ok_or_else(|| format!("the video has no picture at {time:.1} s"))?;
        let picture = rgba(&sample, width, height)?;
        let longest = width.max(height);
        let picture = if longest > max_side {
            let factor = f64::from(max_side) / f64::from(longest);
            imageops::resize(
                &picture,
                ((f64::from(width) * factor).round() as u32).max(1),
                ((f64::from(height) * factor).round() as u32).max(1),
                FilterType::Triangle,
            )
        } else {
            picture
        };

        pictures.push((at, picture));
    }

    Ok(pictures)
}

/// 32-bit RGB (blue first, the fourth byte unused) as RGBA, top row first whichever way it is stored.
fn rgba(sample: &IMFSample, width: u32, height: u32) -> Result<RgbaImage, String> {
    // SAFETY: the buffer is locked while it is read, and only `height` rows of `width` pixels are read.
    unsafe {
        let buffer = sample
            .ConvertToContiguousBuffer()
            .map_err(|error| error.to_string())?;
        let mut pixels = vec![0u8; width as usize * height as usize * 4];
        let row = width as usize * 4;

        if let Ok(planar) = windows::core::Interface::cast::<IMF2DBuffer>(&buffer) {
            let mut first = std::ptr::null_mut();
            let mut pitch = 0i32;
            planar
                .Lock2D(&mut first, &mut pitch)
                .map_err(|error| error.to_string())?;

            for y in 0..height as usize {
                let line = first.offset(y as isize * pitch as isize);
                std::ptr::copy_nonoverlapping(line, pixels[y * row..].as_mut_ptr(), row);
            }

            let _ = planar.Unlock2D();
        } else {
            let mut data = std::ptr::null_mut();
            let mut length = 0u32;
            buffer
                .Lock(&mut data, None, Some(&mut length))
                .map_err(|error| error.to_string())?;
            let length = (length as usize).min(pixels.len());
            std::ptr::copy_nonoverlapping(data, pixels.as_mut_ptr(), length);
            let _ = buffer.Unlock();
        }

        for pixel in pixels.chunks_exact_mut(4) {
            pixel.swap(0, 2);
            pixel[3] = 255;
        }

        RgbaImage::from_raw(width, height, pixels).ok_or_else(|| "the picture has no pixels".into())
    }
}
