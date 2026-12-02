//! Whisper's installed files are int8, which crashed ONNX Runtime's DirectML (on AMD and NVIDIA alike), so on
//! DirectML it runs the full-precision files, pinned to the revisions that were tried. They go in a folder inside the
//! model's, so removing the model removes them.

use super::super::catalog::RemoteFile;
use super::Backend;

#[derive(Debug, Clone, Copy)]
pub struct RuntimeFiles {
    pub folder: &'static str,
    /// Megabytes.
    pub size_mb: u32,
    pub files: &'static [RemoteFile],
    pub encoder: &'static str,
    pub decoder: &'static str,
}

macro_rules! whisper_fp32 {
    ($name:literal, $revision:literal, [$($file:literal),+]) => {
        &[$(RemoteFile {
            url: concat!("https://huggingface.co/csukuangfj/sherpa-onnx-whisper-", $name, "/resolve/", $revision, "/", $file),
            path: $file,
        }),+]
    };
}

const TURBO: &[RemoteFile] = whisper_fp32!(
    "turbo",
    "2ca6ff69fc878651b770880507669577ac41c2ff",
    [
        "turbo-encoder.onnx",
        "turbo-encoder.weights",
        "turbo-decoder.onnx"
    ]
);
const SMALL: &[RemoteFile] = whisper_fp32!(
    "small",
    "8f3c18b358db4d1f2fc1eae49d75cd20989e4309",
    ["small-encoder.onnx", "small-decoder.onnx"]
);
const BASE: &[RemoteFile] = whisper_fp32!(
    "base",
    "bb53ee204431c90d314c1cc08d28d23e5b7927cc",
    ["base-encoder.onnx", "base-decoder.onnx"]
);
const TINY: &[RemoteFile] = whisper_fp32!(
    "tiny",
    "65176e2deb88badc814a94058666cadccc29b61c",
    ["tiny-encoder.onnx", "tiny-decoder.onnx"]
);

const fn directml(
    size_mb: u32,
    files: &'static [RemoteFile],
    encoder: &'static str,
    decoder: &'static str,
) -> RuntimeFiles {
    RuntimeFiles {
        folder: "directml",
        size_mb,
        files,
        encoder,
        decoder,
    }
}

pub fn extra(id: &str, backend: Backend) -> Option<RuntimeFiles> {
    if backend != Backend::DirectMl {
        return None;
    }

    match id {
        "whisper-turbo" => Some(directml(
            3088,
            TURBO,
            "turbo-encoder.onnx",
            "turbo-decoder.onnx",
        )),
        "whisper-small" => Some(directml(
            924,
            SMALL,
            "small-encoder.onnx",
            "small-decoder.onnx",
        )),
        "whisper-base" => Some(directml(
            278,
            BASE,
            "base-encoder.onnx",
            "base-decoder.onnx",
        )),
        "whisper-tiny" => Some(directml(
            145,
            TINY,
            "tiny-encoder.onnx",
            "tiny-decoder.onnx",
        )),
        _ => None,
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::speech::catalog::{SpeechModelFamily, SPEECH_MODELS};

    #[test]
    fn every_whisper_on_directml_has_its_full_precision_files_and_nothing_else_needs_any() {
        for entry in SPEECH_MODELS {
            let files = extra(entry.id, Backend::DirectMl);

            assert_eq!(
                files.is_some(),
                entry.family == SpeechModelFamily::Whisper,
                "{}",
                entry.id
            );
            assert!(extra(entry.id, Backend::Cpu).is_none());

            if let Some(files) = files {
                assert!(files
                    .files
                    .iter()
                    .all(|file| file.url.starts_with("https://") && file.url.ends_with(file.path)));
                assert!(files.files.iter().any(|file| file.path == files.encoder));
                assert!(files.files.iter().any(|file| file.path == files.decoder));
            }
        }
    }
}
