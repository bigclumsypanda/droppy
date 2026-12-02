//! Every file is checked by its content, never by its name alone. SVG bytes stay the user's original and are
//! sanitized on every use, never here.

use sha2::{Digest, Sha256};

pub const MAX_WORKSPACE_FILE_BYTES: u64 = 16 * 1024 * 1024;

/// Extension included.
pub const MAX_WORKSPACE_FILE_NAME_CHARS: usize = 128;

pub struct WorkspaceFileType {
    pub extension: &'static str,
    pub aliases: &'static [&'static str],
    pub media_type: &'static str,
    content: Content,
}

#[derive(Clone, Copy)]
enum Content {
    Png,
    Jpeg,
    Gif,
    Webp,
    /// Well-formed XML (no DTD) whose root element is `svg`.
    Svg,
    Pdf,
    /// UTF-8 text without NUL bytes.
    Text,
}

pub const WORKSPACE_FILE_TYPES: &[WorkspaceFileType] = &[
    WorkspaceFileType {
        extension: "png",
        aliases: &[],
        media_type: "image/png",
        content: Content::Png,
    },
    WorkspaceFileType {
        extension: "jpg",
        aliases: &["jpeg"],
        media_type: "image/jpeg",
        content: Content::Jpeg,
    },
    WorkspaceFileType {
        extension: "webp",
        aliases: &[],
        media_type: "image/webp",
        content: Content::Webp,
    },
    WorkspaceFileType {
        extension: "gif",
        aliases: &[],
        media_type: "image/gif",
        content: Content::Gif,
    },
    WorkspaceFileType {
        extension: "svg",
        aliases: &[],
        media_type: "image/svg+xml",
        content: Content::Svg,
    },
    WorkspaceFileType {
        extension: "pdf",
        aliases: &[],
        media_type: "application/pdf",
        content: Content::Pdf,
    },
    WorkspaceFileType {
        extension: "txt",
        aliases: &["text"],
        media_type: "text/plain",
        content: Content::Text,
    },
    WorkspaceFileType {
        extension: "md",
        aliases: &["markdown"],
        media_type: "text/markdown",
        content: Content::Text,
    },
    WorkspaceFileType {
        extension: "csv",
        aliases: &[],
        media_type: "text/csv",
        content: Content::Text,
    },
    WorkspaceFileType {
        extension: "json",
        aliases: &[],
        media_type: "application/json",
        content: Content::Text,
    },
];

pub fn picker_extensions() -> Vec<&'static str> {
    WORKSPACE_FILE_TYPES
        .iter()
        .flat_map(|file_type| {
            std::iter::once(file_type.extension).chain(file_type.aliases.iter().copied())
        })
        .collect()
}

pub fn type_for_name(name: &str) -> Option<&'static WorkspaceFileType> {
    let extension = name.rsplit_once('.')?.1.to_ascii_lowercase();
    WORKSPACE_FILE_TYPES.iter().find(|file_type| {
        file_type.extension == extension || file_type.aliases.contains(&extension.as_str())
    })
}

impl WorkspaceFileType {
    pub fn matches(&self, bytes: &[u8]) -> bool {
        match self.content {
            Content::Png => bytes.starts_with(b"\x89PNG\r\n\x1a\n"),
            Content::Jpeg => bytes.starts_with(&[0xFF, 0xD8, 0xFF]),
            Content::Gif => bytes.starts_with(b"GIF87a") || bytes.starts_with(b"GIF89a"),
            Content::Webp => {
                bytes.len() >= 12 && &bytes[0..4] == b"RIFF" && &bytes[8..12] == b"WEBP"
            }
            Content::Svg => is_svg(bytes),
            Content::Pdf => bytes.starts_with(b"%PDF-"),
            Content::Text => is_text(bytes),
        }
    }
}

fn is_text(bytes: &[u8]) -> bool {
    !bytes.contains(&0) && std::str::from_utf8(bytes).is_ok()
}

/// roxmltree refuses DTDs by default, so entity expansion never runs here.
fn is_svg(bytes: &[u8]) -> bool {
    if !is_text(bytes) {
        return false;
    }
    let Ok(text) = std::str::from_utf8(bytes) else {
        return false;
    };
    let text = text.strip_prefix('\u{feff}').unwrap_or(text);

    roxmltree::Document::parse(text)
        .is_ok_and(|document| document.root_element().tag_name().name() == "svg")
}

pub fn sha256_hex(bytes: &[u8]) -> String {
    Sha256::digest(bytes)
        .iter()
        .map(|byte| format!("{byte:02x}"))
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn types_are_checked_by_content_not_by_name() {
        let png = type_for_name("Mood.PNG").expect("png");
        let svg = type_for_name("logo.svg").expect("svg");
        let text = type_for_name("brief.markdown").expect("md");

        assert!(png.matches(b"\x89PNG\r\n\x1a\nbody"));
        assert!(!png.matches(b"GIF89a"));
        assert!(svg.matches(br#"<?xml version="1.0"?><svg xmlns="http://www.w3.org/2000/svg"/>"#));
        assert!(!svg.matches(b"<html><svg/></html>"));
        assert!(!svg.matches(
            br#"<!DOCTYPE svg [<!ENTITY a "x">]><svg xmlns="http://www.w3.org/2000/svg">&a;</svg>"#
        ));
        assert!(text.matches("# Brief".as_bytes()));
        assert!(!text.matches(b"bin\0ary"));
        assert_eq!(text.extension, "md");
        assert!(type_for_name("script.js").is_none());
        assert!(type_for_name("noextension").is_none());
    }
}
