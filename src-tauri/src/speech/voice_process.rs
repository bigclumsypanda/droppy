//! One sentence at a time, in the protocol the engine's source describes.

use std::path::Path;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::mpsc::Receiver;
use std::time::Duration;

use serde::Serialize;

use super::engine_process::{
    Engine, EngineFrame, EngineProcess, EngineStart, Launch, LoadReport, FRAME_FAILED,
};

pub const OMNI_ENGINE: Engine = Engine {
    launch: Launch::Python {
        folder: "omni-voice",
        script: "engine.py",
    },
    path_variable: "DROPPY_OMNI_VOICE",
    title: "the OmniVoice engine",
    setup: "pnpm voice:omni",
};

/// Well under a second when measured; past it the engine is taken for stuck and stopped.
const CHUNK_TIMEOUT: Duration = Duration::from_secs(20);

const FRAME_CHUNK: u8 = 1;
const FRAME_END: u8 = 2;

#[derive(Serialize)]
#[serde(tag = "kind", rename_all = "camelCase")]
enum Message<'a> {
    Speak {
        text: &'a str,
        speaker: &'a str,
        language: &'a str,
        /// Ignored by an engine without feelings.
        #[serde(skip_serializing_if = "Option::is_none")]
        emotion: Option<&'a str>,
        #[serde(skip_serializing_if = "Option::is_none")]
        speed: Option<f32>,
    },
    /// So its first line does not wait; no answer comes.
    Prepare {
        speaker: &'a str,
    },
    Cancel,
}

pub struct EngineLine<'a> {
    pub text: &'a str,
    /// In the engine's own spelling.
    pub speaker: &'a str,
    pub language: &'a str,
    pub emotion: Option<&'a str>,
    pub speed: Option<f32>,
}

pub struct VoiceProcess {
    engine: EngineProcess,
    /// Only then is there anything to cancel.
    speaking: AtomicBool,
}

impl VoiceProcess {
    /// Waits until the model is loaded.
    pub fn start(
        engine: &Engine,
        model_dir: &Path,
        report: LoadReport<'_>,
    ) -> Result<Self, String> {
        Self::start_with(engine, &EngineStart::folder(model_dir), report)
    }

    pub fn start_with(
        engine: &Engine,
        start: &EngineStart,
        report: LoadReport<'_>,
    ) -> Result<Self, String> {
        Ok(Self {
            engine: EngineProcess::start_with(engine, start, report)?,
            speaking: AtomicBool::new(false),
        })
    }

    /// `on_chunk` gets each piece as it is generated (a `u32` sample rate, then `f32` samples, little-endian).
    pub fn speak(
        &self,
        line: &EngineLine<'_>,
        on_chunk: &mut dyn FnMut(Vec<u8>),
    ) -> Result<(), String> {
        let frames = self.engine.turn()?;

        // What a cancelled sentence still had on its way belongs to nobody.
        while frames.try_recv().is_ok() {}

        self.send(&Message::Speak {
            text: line.text,
            speaker: line.speaker,
            language: line.language,
            emotion: line.emotion,
            speed: line.speed,
        })?;
        self.speaking.store(true, Ordering::SeqCst);
        let outcome = self.listen(&frames, on_chunk);
        self.speaking.store(false, Ordering::SeqCst);

        outcome
    }

    pub fn prepare(&self, speaker: &str) -> Result<(), String> {
        self.send(&Message::Prepare { speaker })
    }

    /// At its next chunk. With none being spoken nothing is sent: a cancel waiting in the engine's input would cut the
    /// next sentence.
    pub fn cancel(&self) {
        if self.speaking.load(Ordering::SeqCst) {
            let _ = self.send(&Message::Cancel);
        }
    }

    pub fn alive(&self) -> bool {
        self.engine.alive()
    }

    fn listen(
        &self,
        frames: &Receiver<EngineFrame>,
        on_chunk: &mut dyn FnMut(Vec<u8>),
    ) -> Result<(), String> {
        loop {
            match self.engine.receive(frames, CHUNK_TIMEOUT) {
                Ok(frame) if frame.kind == FRAME_CHUNK => on_chunk(frame.payload),
                Ok(frame) if frame.kind == FRAME_END => return Ok(()),
                Ok(frame) if frame.kind == FRAME_FAILED => {
                    return Err(String::from_utf8_lossy(&frame.payload).into_owned());
                }
                Ok(_) => {}
                Err(reason) => {
                    // Stuck or gone: it is ended, and the next sentence starts it anew.
                    self.engine.kill();

                    return Err(reason);
                }
            }
        }
    }

    fn send(&self, message: &Message<'_>) -> Result<(), String> {
        let mut line = serde_json::to_vec(message).map_err(|error| error.to_string())?;
        line.push(b'\n');

        self.engine.send(&line)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_sentence_is_asked_for_as_one_json_line() {
        let line = serde_json::to_string(&Message::Speak {
            text: "Bonjour",
            speaker: "uncle_fu",
            language: "fr",
            emotion: None,
            speed: None,
        })
        .unwrap();

        assert_eq!(
            line,
            r#"{"kind":"speak","text":"Bonjour","speaker":"uncle_fu","language":"fr"}"#
        );

        let felt = serde_json::to_string(&Message::Speak {
            text: "¡Vamos!",
            speaker: "mark",
            language: "es",
            emotion: Some("angry"),
            speed: Some(1.2),
        })
        .unwrap();

        assert_eq!(
            felt,
            r#"{"kind":"speak","text":"¡Vamos!","speaker":"mark","language":"es","emotion":"angry","speed":1.2}"#
        );
        assert_eq!(
            serde_json::to_string(&Message::Cancel).unwrap(),
            r#"{"kind":"cancel"}"#
        );
    }
}
