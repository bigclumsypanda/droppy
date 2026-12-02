//! Droppy's GPU ear, over its standard streams:
//!
//! * stdin — one JSON line `{"kind":"transcribe","samples":N,"language":"ru"}` (no language: detected), then N
//!   little-endian `f32` samples of 16 kHz mono audio. Closing stdin ends the process, so it never outlives the app
//!   and keeps the video memory.
//! * stdout — frames of one kind byte, a little-endian `u32` length and that many bytes: `READY` once loaded, then
//!   per request `HEARD` with the text (empty for what was not speech) or `FAILED` with the reason.
//! * stderr — lines for the app's log.

mod phantoms;
mod whisper;

use std::io::{self, BufRead, Write};

use anyhow::{Context, Result};
use serde::Deserialize;

use whisper::Ear;

const FRAME_READY: u8 = 0;
const FRAME_FAILED: u8 = 3;
const FRAME_HEARD: u8 = 4;

const MAX_SAMPLES: usize = 30 * 16_000;

#[derive(Debug, Deserialize)]
#[serde(tag = "kind", rename_all = "camelCase")]
enum Message {
    Transcribe(Phrase),
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct Phrase {
    samples: usize,
    /// Absent: detect it.
    #[serde(default)]
    language: Option<String>,
}

fn main() {
    let mut out = io::stdout().lock();
    let Some(model_dir) = std::env::args().nth(1) else {
        fail(&mut out, "the ear needs the model's folder");
        std::process::exit(2);
    };

    let mut ear = match Ear::load(std::path::Path::new(&model_dir)) {
        Ok(ear) => ear,
        Err(error) => {
            fail(&mut out, &format!("{error:#}"));
            std::process::exit(1);
        }
    };

    frame(&mut out, FRAME_READY, &[]);
    let mut input = io::stdin().lock();

    loop {
        match next_phrase(&mut input) {
            Ok(Some((phrase, samples))) => match ear.hear(&samples, phrase.language.as_deref()) {
                Ok(text) => frame(&mut out, FRAME_HEARD, text.as_bytes()),
                Err(error) => fail(&mut out, &format!("{error:#}")),
            },
            Ok(None) => break,
            // Out of step with the app: nothing after this can be read as a request.
            Err(error) => {
                fail(&mut out, &format!("{error:#}"));
                break;
            }
        }
    }
}

/// `None` once stdin is closed.
fn next_phrase(input: &mut impl BufRead) -> Result<Option<(Phrase, Vec<f32>)>> {
    let mut line = String::new();

    if input.read_line(&mut line)? == 0 {
        return Ok(None);
    }

    let Message::Transcribe(phrase) = serde_json::from_str(&line).context("unreadable request")?;

    if phrase.samples > MAX_SAMPLES {
        anyhow::bail!("a phrase of {} samples is too long", phrase.samples);
    }

    let mut bytes = vec![0_u8; phrase.samples * 4];
    input
        .read_exact(&mut bytes)
        .context("the audio broke off")?;

    Ok(Some((phrase, samples_of(&bytes))))
}

fn samples_of(bytes: &[u8]) -> Vec<f32> {
    bytes
        .chunks_exact(4)
        .map(|chunk| f32::from_le_bytes([chunk[0], chunk[1], chunk[2], chunk[3]]))
        .collect()
}

fn fail(out: &mut impl Write, reason: &str) {
    eprintln!("ear: {reason}");
    frame(out, FRAME_FAILED, reason.as_bytes());
}

/// A write that fails means the app is gone; the next read of stdin ends the process.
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
    fn a_request_is_a_line_and_the_samples_it_counts() {
        let mut stream = br#"{"kind":"transcribe","samples":2,"language":"ru"}"#.to_vec();
        stream.push(b'\n');
        stream.extend_from_slice(&0.5_f32.to_le_bytes());
        stream.extend_from_slice(&(-0.25_f32).to_le_bytes());
        stream.extend_from_slice(br#"{"kind":"transcribe","samples":0}"#);
        stream.push(b'\n');
        let mut input = stream.as_slice();

        let (phrase, samples) = next_phrase(&mut input).unwrap().expect("a request");
        assert_eq!(phrase.language.as_deref(), Some("ru"));
        assert_eq!(samples, vec![0.5, -0.25]);

        let (phrase, samples) = next_phrase(&mut input).unwrap().expect("a request");
        assert!(phrase.language.is_none() && samples.is_empty());
        assert!(next_phrase(&mut input).unwrap().is_none());
    }

    #[test]
    fn a_phrase_longer_than_the_window_or_cut_short_is_refused() {
        let mut long =
            format!(r#"{{"kind":"transcribe","samples":{}}}"#, MAX_SAMPLES + 1).into_bytes();
        long.push(b'\n');
        assert!(next_phrase(&mut long.as_slice()).is_err());

        let mut short = br#"{"kind":"transcribe","samples":4}"#.to_vec();
        short.push(b'\n');
        short.extend_from_slice(&[0, 0, 0]);
        assert!(next_phrase(&mut short.as_slice()).is_err());
    }
}
