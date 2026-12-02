//! Through Vision, in every preferred language it can recognize (English always). A small picture is enlarged first,
//! as small type reads better bigger.

use image::{imageops, RgbaImage};
use objc2::rc::{autoreleasepool, Retained};
use objc2::AnyThread;
use objc2_core_foundation::{CFData, CGFloat};
use objc2_core_graphics::{
    CGBitmapInfo, CGColorRenderingIntent, CGColorSpace, CGDataProvider, CGImage, CGImageAlphaInfo,
};
use objc2_foundation::{NSArray, NSDictionary, NSLocale, NSRange, NSString};
use objc2_vision::{
    VNImageRequestHandler, VNRecognizeTextRequest, VNRequest, VNRequestTextRecognitionLevel,
};

use crate::desktop::{Bounds, Word};

const READ_SIDE: u32 = 2000;

pub fn read(picture: &RgbaImage, origin: (i32, i32)) -> Result<Vec<Word>, String> {
    let long = picture.width().max(picture.height()).max(1);
    let enlarge = (f64::from(READ_SIDE) / f64::from(long)).clamp(1.0, 3.0);
    let read = if enlarge > 1.0 {
        imageops::resize(
            picture,
            (f64::from(picture.width()) * enlarge).round() as u32,
            (f64::from(picture.height()) * enlarge).round() as u32,
            imageops::FilterType::CatmullRom,
        )
    } else {
        picture.clone()
    };
    // Vision's boxes come back in parts of the picture; the screen's are the picture's own pixels.
    let (width, height) = (f64::from(picture.width()), f64::from(picture.height()));

    autoreleasepool(|_| {
        let image = cg_image(&read).ok_or("the picture could not be handed to Vision")?;
        let request = VNRecognizeTextRequest::new();

        request.setRecognitionLevel(VNRequestTextRecognitionLevel::Accurate);
        request.setUsesLanguageCorrection(true);
        request.setRecognitionLanguages(&languages(&request));

        let handler = unsafe {
            VNImageRequestHandler::initWithCGImage_options(
                VNImageRequestHandler::alloc(),
                &image,
                &NSDictionary::new(),
            )
        };
        let as_request: &VNRequest = &request;

        handler
            .performRequests_error(&NSArray::from_slice(&[as_request]))
            .map_err(|error| {
                format!(
                    "Vision could not read the picture: {}",
                    error.localizedDescription()
                )
            })?;

        let mut lines: Vec<(f64, Vec<Word>)> = Vec::new();

        for observation in request.results().unwrap_or_default() {
            let Some(candidate) = observation.topCandidates(1).firstObject() else {
                continue;
            };
            let text = candidate.string().to_string();
            let mut words = Vec::new();
            let mut top = f64::MAX;

            for (start, word) in words_of(&text) {
                let range = NSRange::new(start, word.encode_utf16().count());
                // SAFETY: the range lies within the candidate's own string.
                let Ok(found) = (unsafe { candidate.boundingBoxForRange_error(range) }) else {
                    continue;
                };
                // Vision's boxes are parts of the picture, measured from its bottom-left corner.
                let rect = unsafe { found.boundingBox() };
                let x = rect.origin.x * width;
                let y = (1.0 - rect.origin.y - rect.size.height) * height;

                top = top.min(y);
                words.push(Word {
                    text: word.to_string(),
                    bounds: Bounds {
                        x: origin.0 + x.round() as i32,
                        y: origin.1 + y.round() as i32,
                        width: (rect.size.width * width).round().max(1.0) as i32,
                        height: (rect.size.height * height).round().max(1.0) as i32,
                    },
                    line: 0,
                });
            }

            if !words.is_empty() {
                lines.push((top, words));
            }
        }

        lines.sort_by(|one, other| one.0.total_cmp(&other.0));

        Ok(lines
            .into_iter()
            .enumerate()
            .flat_map(|(line, (_, words))| words.into_iter().map(move |word| Word { line, ..word }))
            .collect())
    })
}

/// In UTF-16 units, what Vision's ranges count.
fn words_of(text: &str) -> Vec<(usize, &str)> {
    let mut words = Vec::new();
    let mut offset = 0;
    let mut start = None;

    for (at, character) in text.char_indices() {
        if character.is_whitespace() {
            if let Some((begin, begin_offset)) = start.take() {
                words.push((begin_offset, &text[begin..at]));
            }
        } else if start.is_none() {
            start = Some((at, offset));
        }

        offset += character.len_utf16();
    }

    if let Some((begin, begin_offset)) = start {
        words.push((begin_offset, &text[begin..]));
    }

    words
}

fn languages(request: &VNRecognizeTextRequest) -> Retained<NSArray<NSString>> {
    let supported: Vec<String> = unsafe { request.supportedRecognitionLanguagesAndReturnError() }
        .map(|languages| {
            languages
                .iter()
                .map(|language| language.to_string())
                .collect()
        })
        .unwrap_or_default();
    let mut chosen: Vec<String> = Vec::new();

    for preferred in NSLocale::preferredLanguages()
        .iter()
        .map(|language| language.to_string())
    {
        let base = preferred
            .split(['-', '_'])
            .next()
            .unwrap_or("")
            .to_lowercase();
        let found = supported
            .iter()
            .find(|language| language.eq_ignore_ascii_case(&preferred))
            .or_else(|| {
                supported.iter().find(|language| {
                    language
                        .split('-')
                        .next()
                        .is_some_and(|tag| tag.eq_ignore_ascii_case(&base))
                })
            });

        if let Some(found) = found.filter(|found| !chosen.contains(found)) {
            chosen.push(found.clone());
        }
    }

    if !chosen.iter().any(|language| language.starts_with("en")) {
        chosen.push("en-US".into());
    }

    let strings: Vec<Retained<NSString>> = chosen
        .iter()
        .map(|language| NSString::from_str(language))
        .collect();

    NSArray::from_retained_slice(&strings)
}

fn cg_image(picture: &RgbaImage) -> Option<objc2_core_foundation::CFRetained<CGImage>> {
    let data = CFData::from_bytes(picture.as_raw());
    let provider = CGDataProvider::with_cf_data(Some(&data))?;
    let space = CGColorSpace::new_device_rgb()?;
    let width = picture.width() as usize;

    // SAFETY: the provider holds `width × height` pixels of four bytes, red first, the fourth not used.
    unsafe {
        CGImage::new(
            width,
            picture.height() as usize,
            8,
            32,
            width * 4,
            Some(&space),
            CGBitmapInfo(CGImageAlphaInfo::NoneSkipLast.0),
            Some(&provider),
            std::ptr::null::<CGFloat>(),
            false,
            CGColorRenderingIntent::RenderingIntentDefault,
        )
    }
}

#[cfg(test)]
mod tests {
    #[test]
    fn words_start_where_utf16_counts() {
        assert_eq!(
            super::words_of("  Grüße Welt 🙂 ok "),
            vec![(2, "Grüße"), (8, "Welt"), (13, "🙂"), (16, "ok")]
        );
    }
}
