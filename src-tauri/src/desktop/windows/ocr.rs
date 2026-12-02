//! Windows.Media.Ocr, for windows that draw their own controls (Blender, games). A recognizer reads one script, so the
//! picture is read in the profile language and each other installed one, joined line by line (`readings`).

use image::{imageops::FilterType, DynamicImage, RgbaImage};
use windows::Globalization::Language;
use windows::Graphics::Imaging::{BitmapPixelFormat, SoftwareBitmap};
use windows::Media::Ocr::OcrEngine;
use windows::Storage::Streams::DataWriter;

use crate::desktop::{readings, Bounds, Word};

/// Interface text is small: a picture this small is read at twice its size.
const ENLARGE_BELOW: u32 = 2000;
/// Each reading takes its time.
const MOST_LANGUAGES: usize = 3;

fn failed(error: windows::core::Error) -> String {
    format!("text could not be read: {error}")
}

fn engines() -> Result<Vec<OcrEngine>, String> {
    let first = OcrEngine::TryCreateFromUserProfileLanguages().map_err(failed)?;
    let mut known = vec![primary(&first.RecognizerLanguage().map_err(failed)?)];
    let mut engines = vec![first];

    for language in OcrEngine::AvailableRecognizerLanguages().map_err(failed)? {
        let tag = primary(&language);

        if engines.len() >= MOST_LANGUAGES || known.contains(&tag) {
            continue;
        }

        if let Ok(engine) = OcrEngine::TryCreateFromLanguage(&language) {
            known.push(tag);
            engines.push(engine);
        }
    }

    Ok(engines)
}

/// "en" of "en-GB", so one recognizer reads each language.
fn primary(language: &Language) -> String {
    language
        .LanguageTag()
        .map(|tag| tag.to_string())
        .unwrap_or_default()
        .split('-')
        .next()
        .unwrap_or_default()
        .to_lowercase()
}

pub fn read(picture: &RgbaImage, origin: (i32, i32)) -> Result<Vec<Word>, String> {
    let limit = OcrEngine::MaxImageDimension().map_err(failed)?;
    let longest = picture.width().max(picture.height()).max(1);
    let mut scale: f64 = if longest < ENLARGE_BELOW { 2.0 } else { 1.0 };
    scale = scale.min(f64::from(limit) / f64::from(longest));

    let sized = if (scale - 1.0).abs() > f64::EPSILON {
        let width = (f64::from(picture.width()) * scale) as u32;
        let height = (f64::from(picture.height()) * scale) as u32;

        DynamicImage::ImageRgba8(picture.clone())
            .resize_exact(width, height, FilterType::Triangle)
            .to_rgba8()
    } else {
        picture.clone()
    };

    // SoftwareBitmap takes blue, green, red, alpha.
    let mut pixels = sized.into_raw();

    for pixel in pixels.chunks_exact_mut(4) {
        pixel.swap(0, 2);
    }

    let width = (f64::from(picture.width()) * scale) as i32;
    let height = (f64::from(picture.height()) * scale) as i32;
    let writer = DataWriter::new().map_err(failed)?;
    writer.WriteBytes(&pixels).map_err(failed)?;
    let buffer = writer.DetachBuffer().map_err(failed)?;
    let bitmap =
        SoftwareBitmap::CreateCopyFromBuffer(&buffer, BitmapPixelFormat::Bgra8, width, height)
            .map_err(failed)?;
    let readings = engines()?
        .iter()
        .map(|engine| recognize(engine, &bitmap, scale, origin))
        .collect::<Result<Vec<_>, _>>()?;

    Ok(readings::join(readings))
}

fn recognize(
    engine: &OcrEngine,
    bitmap: &SoftwareBitmap,
    scale: f64,
    origin: (i32, i32),
) -> Result<Vec<Word>, String> {
    let result = engine
        .RecognizeAsync(bitmap)
        .map_err(failed)?
        .join()
        .map_err(failed)?;
    let mut words = Vec::new();

    for (line_index, line) in result.Lines().map_err(failed)?.into_iter().enumerate() {
        for word in line.Words().map_err(failed)? {
            let rect = word.BoundingRect().map_err(failed)?;
            let text = word.Text().map_err(failed)?.to_string();

            words.push(Word {
                text,
                line: line_index,
                bounds: Bounds {
                    x: origin.0 + (f64::from(rect.X) / scale) as i32,
                    y: origin.1 + (f64::from(rect.Y) / scale) as i32,
                    width: (f64::from(rect.Width) / scale).ceil() as i32,
                    height: (f64::from(rect.Height) / scale).ceil() as i32,
                },
            });
        }
    }

    Ok(words)
}

#[cfg(test)]
mod tests {
    use super::*;

    /// In an app that is not packaged.
    #[test]
    fn reads_words_and_where_they_are() {
        let mut fonts = resvg::usvg::fontdb::Database::new();
        fonts.load_system_fonts();
        let options = resvg::usvg::Options {
            fontdb: std::sync::Arc::new(fonts),
            ..Default::default()
        };
        let svg = r##"<svg xmlns="http://www.w3.org/2000/svg" width="360" height="60"><rect width="360" height="60" fill="#1e1e1e"/><text x="12" y="38" font-family="Segoe UI, Arial" font-size="20" fill="#e6e6e6">File Edit Render Window</text></svg>"##;
        let tree = resvg::usvg::Tree::from_str(svg, &options).expect("svg");
        let mut pixmap = resvg::tiny_skia::Pixmap::new(360, 60).expect("pixmap");
        resvg::render(
            &tree,
            resvg::tiny_skia::Transform::default(),
            &mut pixmap.as_mut(),
        );
        let picture = RgbaImage::from_raw(360, 60, pixmap.data().to_vec()).expect("picture");

        let words = read(&picture, (100, 200)).expect("ocr");
        let texts: Vec<&str> = words.iter().map(|word| word.text.as_str()).collect();

        assert!(texts.contains(&"Render"), "read {texts:?}");
        let render = words
            .iter()
            .find(|word| word.text == "Render")
            .expect("Render");
        assert!(
            render.bounds.x > 100 && render.bounds.y >= 200,
            "{:?}",
            render.bounds
        );
    }
}
