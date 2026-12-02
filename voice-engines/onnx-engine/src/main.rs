//! Droppy's DirectML engine. It loads one sherpa-onnx model on the GPU
//! the app names and answers the app over its standard streams, in the
//! protocol of the app's other engines (`src-tauri/src/speech/engine_process.rs`):
//!
//! * its one argument is the spec, JSON: the model's files, the provider and
//!   the adapter (`spec.rs`);
//! * stdin: a recognizer takes `{"kind":"transcribe","samples":N}` lines, each
//!   followed by N little-endian `f32` samples of 16 kHz mono audio, as the GPU
//!   ear does; a voice takes `{"kind":"speak","text":…,"speaker":"<style>",
//!   "language":…,"speed":…}` lines (`prepare` and `cancel` are read and let
//!   be: a sentence is made at once). Closing stdin ends the process, so it
//!   never outlives the app and keeps the video memory;
//! * stdout: frames of one kind byte, a little-endian `u32` length and that
//!   many bytes: `READY` once the model is loaded, then `HEARD` with a phrase's
//!   text, or a sentence as one `CHUNK` (a `u32` sample rate and `f32`
//!   samples, as the model said it) closed by `END`, or `FAILED` with why.

// Off Windows the engine only says DirectML is not there: its protocol and spec are kept compiling, unused.
#![cfg_attr(not(windows), allow(dead_code))]

mod spec;

#[cfg(windows)]
mod models;

use std::io::{self, BufRead, Write};

use anyhow::{Context, Result};
use serde::Deserialize;

const FRAME_READY: u8 = 0;
const FRAME_CHUNK: u8 = 1;
const FRAME_END: u8 = 2;
const FRAME_FAILED: u8 = 3;
const FRAME_HEARD: u8 = 4;

const MAX_SAMPLES: usize = 30 * 16_000;

#[derive(Debug, Deserialize)]
#[serde(tag = "kind", rename_all = "camelCase")]
enum Message {
    Transcribe {
        samples: usize,
    },
    Speak {
        text: String,
        speaker: String,
        language: String,
        #[serde(default)]
        speed: Option<f32>,
    },
    Prepare {},
    Cancel,
}

fn main() {
    let mut out = io::stdout().lock();

    if let Err(error) = run(&mut out) {
        fail(&mut out, &format!("{error:#}"));
        std::process::exit(1);
    }
}

#[cfg(not(windows))]
fn run(_out: &mut impl Write) -> Result<()> {
    anyhow::bail!("DirectML runs on Windows only")
}

#[cfg(windows)]
fn run(out: &mut impl Write) -> Result<()> {
    let spec: spec::Spec = serde_json::from_str(
        &std::env::args()
            .nth(1)
            .context("the engine needs its spec")?,
    )
    .context("unreadable spec")?;
    let loaded = models::load(spec)?;

    frame(out, FRAME_READY, &[]);
    let mut input = io::stdin().lock();

    while let Some(message) = next_message(&mut input)? {
        match (message, &loaded) {
            (Request::Phrase(samples), models::Loaded::Ear(ear)) => {
                frame(out, FRAME_HEARD, ear.hear(&samples).as_bytes())
            }
            (
                Request::Sentence {
                    text,
                    style,
                    language,
                    speed,
                },
                models::Loaded::Voice(voice),
            ) => match voice.speak(&text, style, &language, speed) {
                Ok((samples, rate)) => {
                    let mut chunk = Vec::with_capacity(4 + samples.len() * 4);
                    chunk.extend_from_slice(&rate.to_le_bytes());

                    for sample in samples {
                        chunk.extend_from_slice(&sample.to_le_bytes());
                    }

                    frame(out, FRAME_CHUNK, &chunk);
                    frame(out, FRAME_END, &[]);
                }
                Err(error) => fail(out, &format!("{error:#}")),
            },
            (Request::Nothing, _) => {}
            _ => fail(out, "this engine was loaded for another kind of model"),
        }
    }

    Ok(())
}

enum Request {
    Phrase(Vec<f32>),
    Sentence {
        text: String,
        style: i32,
        language: String,
        speed: f32,
    },
    /// Read and let be (`prepare`, `cancel`).
    Nothing,
}

/// `None` once stdin is closed.
fn next_message(input: &mut impl BufRead) -> Result<Option<Request>> {
    let mut line = String::new();

    if input.read_line(&mut line)? == 0 {
        return Ok(None);
    }

    let request = match serde_json::from_str(&line).context("unreadable request")? {
        Message::Transcribe { samples } => {
            if samples > MAX_SAMPLES {
                anyhow::bail!("a phrase of {samples} samples is too long");
            }

            let mut bytes = vec![0_u8; samples * 4];
            input
                .read_exact(&mut bytes)
                .context("the audio broke off")?;

            Request::Phrase(
                bytes
                    .chunks_exact(4)
                    .map(|chunk| f32::from_le_bytes([chunk[0], chunk[1], chunk[2], chunk[3]]))
                    .collect(),
            )
        }
        Message::Speak {
            text,
            speaker,
            language,
            speed,
        } => Request::Sentence {
            text,
            style: speaker.parse().context("the voice's style is a number")?,
            language,
            speed: speed.unwrap_or(1.0),
        },
        Message::Prepare {} | Message::Cancel => Request::Nothing,
    };

    Ok(Some(request))
}

fn fail(out: &mut impl Write, reason: &str) {
    eprintln!("onnx engine: {reason}");
    frame(out, FRAME_FAILED, reason.as_bytes());
}

/// Writes one frame. A write that fails means the app is gone; the next read of stdin ends the process.
fn frame(out: &mut impl Write, kind: u8, payload: &[u8]) {
    let _ = out
        .write_all(&[kind])
        .and_then(|()| out.write_all(&(payload.len() as u32).to_le_bytes()))
        .and_then(|()| out.write_all(payload))
        .and_then(|()| out.flush());
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_phrase_and_a_sentence_are_read_as_the_other_engines_send_them() {
        let mut stream = br#"{"kind":"transcribe","samples":2}"#.to_vec();
        stream.push(b'\n');
        stream.extend_from_slice(&0.5_f32.to_le_bytes());
        stream.extend_from_slice(&(-0.25_f32).to_le_bytes());
        stream.extend_from_slice(
            br#"{"kind":"speak","text":"Hi","speaker":"7","language":"en","speed":1.05}"#,
        );
        stream.push(b'\n');
        stream.extend_from_slice(br#"{"kind":"prepare","speaker":"7"}"#);
        stream.push(b'\n');
        stream.extend_from_slice(br#"{"kind":"cancel"}"#);
        stream.push(b'\n');
        let mut input = stream.as_slice();

        assert!(
            matches!(next_message(&mut input).unwrap(), Some(Request::Phrase(samples)) if samples == vec![0.5, -0.25])
        );
        assert!(matches!(
            next_message(&mut input).unwrap(),
            Some(Request::Sentence { style: 7, ref language, .. }) if language == "en"
        ));
        assert!(matches!(
            next_message(&mut input).unwrap(),
            Some(Request::Nothing)
        ));
        assert!(matches!(
            next_message(&mut input).unwrap(),
            Some(Request::Nothing)
        ));
        assert!(next_message(&mut input).unwrap().is_none());
    }

    #[test]
    fn a_phrase_too_long_is_refused() {
        let mut long =
            format!(r#"{{"kind":"transcribe","samples":{}}}"#, MAX_SAMPLES + 1).into_bytes();
        long.push(b'\n');

        assert!(next_message(&mut long.as_slice()).is_err());
    }
}
