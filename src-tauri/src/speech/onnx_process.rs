//! The card is named in `SHERPA_ONNX_DML_DEVICE_ID` when the engine starts: sherpa-onnx's C runtime reads only the
//! environment the process began with.

use std::collections::HashMap;
use std::path::Path;

use serde::Serialize;

use super::catalog::{SpeechModelEntry, SpeechModelFamily};
use super::engine_process::{Engine, EngineStart, Launch};
use super::engines::{find_file, path_text, prefer_int8, MODEL_THREADS, WHISPER_OPTIONS};
use super::runtimes::files::RuntimeFiles;
use super::runtimes::Runtime;
use super::supertonic::{supertonic_files, VOICE_STEPS};

pub const ONNX_ENGINE: Engine = Engine {
    launch: Launch::Program("droppy-onnx-engine"),
    path_variable: "DROPPY_ONNX_ENGINE",
    title: "the DirectML engine",
    setup: "pnpm voice:build",
};

/// `scripts/build-sherpa-directml.mjs` adds it to sherpa-onnx.
const ADAPTER_VARIABLE: &str = "SHERPA_ONNX_DML_DEVICE_ID";

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct Spec {
    model: Model,
    provider: &'static str,
    threads: i32,
}

#[derive(Serialize)]
#[serde(tag = "kind", rename_all = "camelCase")]
enum Model {
    Transducer {
        encoder: String,
        decoder: String,
        joiner: String,
        tokens: String,
    },
    Whisper {
        encoder: String,
        decoder: String,
        tokens: String,
        #[serde(skip_serializing_if = "Option::is_none")]
        language: Option<String>,
        options: HashMap<String, String>,
    },
    #[serde(rename_all = "camelCase")]
    Supertonic {
        duration_predictor: String,
        text_encoder: String,
        vector_estimator: String,
        vocoder: String,
        tts_json: String,
        unicode_indexer: String,
        voice_style: String,
        steps: i32,
    },
}

/// `extra`: the full-precision files a model needs on DirectML (Whisper's), in their folder inside `dir`.
pub fn recognizer_start(
    dir: &Path,
    entry: &SpeechModelEntry,
    language: Option<&str>,
    runtime: &Runtime,
    extra: Option<RuntimeFiles>,
) -> Result<EngineStart, String> {
    let model = match entry.family {
        SpeechModelFamily::NemoTransducer => Model::Transducer {
            encoder: path_text(&prefer_int8(dir, "encoder")?),
            decoder: path_text(&prefer_int8(dir, "decoder")?),
            joiner: path_text(&prefer_int8(dir, "joiner")?),
            tokens: tokens(dir)?,
        },
        SpeechModelFamily::Whisper => {
            let files = extra.ok_or("Whisper has no files for this GPU")?;
            let folder = dir.join(files.folder);
            let present = |name: &str| {
                let path = folder.join(name);
                path.is_file()
                    .then(|| path_text(&path))
                    .ok_or_else(|| format!("{} is not downloaded for the GPU", entry.title))
            };

            Model::Whisper {
                encoder: present(files.encoder)?,
                decoder: present(files.decoder)?,
                tokens: tokens(dir)?,
                language: language.map(str::to_owned),
                options: WHISPER_OPTIONS
                    .iter()
                    .map(|(key, value)| ((*key).to_string(), (*value).to_string()))
                    .collect(),
            }
        }
        _ => return Err(format!("{} does not hear on DirectML", entry.title)),
    };

    start(model, runtime)
}

pub fn voice_start(dir: &Path, runtime: &Runtime) -> Result<EngineStart, String> {
    let files = supertonic_files(dir)?;

    start(
        Model::Supertonic {
            duration_predictor: files.duration_predictor,
            text_encoder: files.text_encoder,
            vector_estimator: files.vector_estimator,
            vocoder: files.vocoder,
            tts_json: files.tts_json,
            unicode_indexer: files.unicode_indexer,
            voice_style: files.voice_style,
            steps: VOICE_STEPS,
        },
        runtime,
    )
}

fn tokens(dir: &Path) -> Result<String, String> {
    Ok(path_text(&find_file(dir, |name| {
        name.ends_with("tokens.txt")
    })?))
}

fn start(model: Model, runtime: &Runtime) -> Result<EngineStart, String> {
    let adapter = runtime
        .adapter()
        .ok_or("DirectML needs a GPU Windows lists")?;
    let spec = serde_json::to_string(&Spec {
        model,
        provider: "directml",
        threads: MODEL_THREADS,
    })
    .map_err(|error| error.to_string())?;

    Ok(EngineStart {
        argument: spec.into(),
        environment: vec![(ADAPTER_VARIABLE.to_string(), adapter.to_string())],
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_spec_is_written_as_the_engine_reads_it() {
        let spec = serde_json::to_string(&Spec {
            model: Model::Transducer {
                encoder: "e".into(),
                decoder: "d".into(),
                joiner: "j".into(),
                tokens: "t".into(),
            },
            provider: "directml",
            threads: 4,
        })
        .unwrap();

        assert_eq!(
            spec,
            r#"{"model":{"kind":"transducer","encoder":"e","decoder":"d","joiner":"j","tokens":"t"},"provider":"directml","threads":4}"#
        );
    }

    #[test]
    fn the_cpu_has_no_adapter_to_start_on() {
        assert!(start(
            Model::Transducer {
                encoder: String::new(),
                decoder: String::new(),
                joiner: String::new(),
                tokens: String::new(),
            },
            &Runtime::cpu(),
        )
        .is_err());
    }
}
