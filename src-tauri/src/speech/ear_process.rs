//! One phrase per request (a JSON line, then its samples); empty text for what the engine took for no speech. The
//! protocol is in the engine's `main.rs`.

use std::path::Path;
use std::time::Duration;

use serde::Serialize;

use super::engine_process::{Engine, EngineProcess, EngineStart, Launch, LoadReport, FRAME_FAILED};

pub const EAR_ENGINE: Engine = Engine {
    launch: Launch::Program("droppy-whisper-ear"),
    path_variable: "DROPPY_WHISPER_EAR",
    title: "the GPU ear",
    setup: "pnpm voice:build",
};

/// Under a second when measured; past it the engine is taken for stuck and stopped.
const PHRASE_TIMEOUT: Duration = Duration::from_secs(30);

/// Whisper's thirty seconds at 16 kHz.
const MAX_SAMPLES: usize = 30 * 16_000;

const FRAME_HEARD: u8 = 4;

#[derive(Serialize)]
#[serde(tag = "kind", rename_all = "camelCase")]
enum Message<'a> {
    Transcribe {
        samples: usize,
        #[serde(skip_serializing_if = "Option::is_none")]
        language: Option<&'a str>,
    },
}

/// The GPU ear, or the DirectML engine loaded with a recognizer.
pub struct EarProcess {
    engine: EngineProcess,
}

impl EarProcess {
    /// Waits until the model is loaded.
    pub fn start(model_dir: &Path, report: LoadReport<'_>) -> Result<Self, String> {
        Self::start_with(&EAR_ENGINE, &EngineStart::folder(model_dir), report)
    }

    pub fn start_with(
        engine: &Engine,
        start: &EngineStart,
        report: LoadReport<'_>,
    ) -> Result<Self, String> {
        Ok(Self {
            engine: EngineProcess::start_with(engine, start, report)?,
        })
    }

    /// The last thirty seconds of a longer phrase; `language`, or the one it sounds like.
    pub fn transcribe(&self, samples: &[f32], language: Option<&str>) -> Result<String, String> {
        let samples = &samples[samples.len().saturating_sub(MAX_SAMPLES)..];
        let frames = self.engine.turn()?;

        // An answer to a request that was given up on belongs to nobody.
        while frames.try_recv().is_ok() {}

        self.engine.send(&request(samples, language)?)?;

        match self.engine.receive(&frames, PHRASE_TIMEOUT) {
            Ok(frame) if frame.kind == FRAME_HEARD => {
                Ok(String::from_utf8_lossy(&frame.payload).into_owned())
            }
            Ok(frame) if frame.kind == FRAME_FAILED => {
                Err(String::from_utf8_lossy(&frame.payload).into_owned())
            }
            Ok(_) => Err("the engine answered out of turn".into()),
            Err(reason) => {
                // Stuck or gone: it is ended, and the next phrase starts it anew.
                self.engine.kill();

                Err(reason)
            }
        }
    }

    pub fn alive(&self) -> bool {
        self.engine.alive()
    }
}

/// One JSON line, then little-endian `f32` samples.
fn request(samples: &[f32], language: Option<&str>) -> Result<Vec<u8>, String> {
    let mut bytes = serde_json::to_vec(&Message::Transcribe {
        samples: samples.len(),
        language,
    })
    .map_err(|error| error.to_string())?;
    bytes.push(b'\n');
    bytes.reserve(samples.len() * 4);

    for sample in samples {
        bytes.extend_from_slice(&sample.to_le_bytes());
    }

    Ok(bytes)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_phrase_is_asked_for_as_a_line_and_its_samples() {
        let bytes = request(&[0.5, -0.25], Some("ru")).unwrap();
        let line_end = bytes.iter().position(|byte| *byte == b'\n').unwrap();

        assert_eq!(
            &bytes[..line_end],
            br#"{"kind":"transcribe","samples":2,"language":"ru"}"#
        );
        assert_eq!(&bytes[line_end + 1..line_end + 5], &0.5_f32.to_le_bytes());
        assert_eq!(bytes.len(), line_end + 1 + 8);
    }

    #[test]
    fn a_phrase_in_no_given_language_names_none() {
        let bytes = request(&[], None).unwrap();

        assert_eq!(bytes, b"{\"kind\":\"transcribe\",\"samples\":0}\n");
    }
}
