//! What a password manager marks as not for other programs (a copied password) is not read: the answer only says
//! something is there (`concealed`).

#[cfg(target_os = "macos")]
mod macos;
#[cfg(windows)]
mod windows;

use serde::Serialize;

use super::pictures;

const PICTURE_SIDE: u32 = 1280;

#[derive(Debug, Serialize)]
#[serde(tag = "kind", rename_all = "camelCase")]
pub enum Held {
    Text {
        text: String,
    },
    /// Base64 JPEG, with its own size before it was fitted.
    Picture {
        data: String,
        width: u32,
        height: u32,
        original_width: u32,
        original_height: u32,
    },
    Files {
        paths: Vec<String>,
    },
    Concealed,
    Empty,
}

pub fn read() -> Result<Held, String> {
    if concealed() {
        return Ok(Held::Concealed);
    }

    let mut clipboard = open()?;

    if let Ok(paths) = clipboard.get().file_list() {
        if !paths.is_empty() {
            return Ok(Held::Files {
                paths: paths
                    .iter()
                    .map(|path| path.to_string_lossy().into_owned())
                    .collect(),
            });
        }
    }

    if let Ok(text) = clipboard.get_text() {
        if !text.is_empty() {
            return Ok(Held::Text { text });
        }
    }

    if let Ok(image) = clipboard.get_image() {
        let (width, height) = (image.width as u32, image.height as u32);
        let picture = image::RgbaImage::from_raw(width, height, image.bytes.into_owned())
            .ok_or("the picture on the clipboard could not be read")?;
        let (fitted, _) = pictures::fit(picture, PICTURE_SIDE, false);
        let shot = pictures::jpeg(fitted)?;

        return Ok(Held::Picture {
            data: shot.data,
            width: shot.width,
            height: shot.height,
            original_width: width,
            original_height: height,
        });
    }

    Ok(Held::Empty)
}

pub fn write_text(text: &str) -> Result<(), String> {
    open()?
        .set_text(text)
        .map_err(|error| format!("the clipboard did not take the text: {error}"))
}

/// As copying them in the file manager does: paste then copies them.
pub fn write_files(paths: &[String]) -> Result<(), String> {
    if let Some(missing) = paths
        .iter()
        .find(|path| !std::path::Path::new(path).exists())
    {
        return Err(format!(
            "\"{missing}\" does not exist; nothing was put on the clipboard"
        ));
    }

    open()?
        .set()
        .file_list(paths)
        .map_err(|error| format!("the clipboard did not take the files: {error}"))
}

fn open() -> Result<arboard::Clipboard, String> {
    arboard::Clipboard::new().map_err(|error| format!("the clipboard cannot be opened: {error}"))
}

fn concealed() -> bool {
    #[cfg(windows)]
    return windows::concealed();

    #[cfg(target_os = "macos")]
    return macos::concealed();

    #[cfg(not(any(windows, target_os = "macos")))]
    return false;
}
