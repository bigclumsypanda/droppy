//! Speech leaves as parts: a little-endian `u32` sample rate and `f32` samples, ready for the webview.

use std::path::Path;

use super::catalog::{SpeechModelEntry, SpeechModelFamily, SpeechVoice};
use super::engine_process::LoadReport;
use super::onnx_process::voice_start;
use super::runtimes::{Backend, Runtime};
use super::stretch;
use super::supertonic::{EngineSynthesizer, InAppSynthesizer, SupertonicVoice, Synthesizer};
use super::voice_process::{EngineLine, VoiceProcess, OMNI_ENGINE};

pub struct Speech<'a> {
    pub text: &'a str,
    pub voice: &'a SpeechVoice,
    /// A BCP 47 subtag.
    pub language: &'a str,
    /// 1.0 is the voice's own pace; every voice is made faster after it speaks, only voices with feelings slower.
    pub speed: f32,
    /// Only voices with feelings follow it.
    pub emotion: Option<&'a str>,
    /// A voice effect's, on top of the voice's own (`stretch::raised`); the length is kept, so captions hold.
    pub pitch: f32,
}

/// Lower and higher than this a voice stops sounding like speech.
pub const PITCH_RANGE: (f32, f32) = (0.5, 2.0);

pub enum Voice {
    Supertonic(SupertonicVoice),
    /// `feeling`: it speaks with the line's feeling and pace.
    Process {
        process: VoiceProcess,
        feeling: bool,
    },
}

impl Voice {
    pub fn load(
        dir: &Path,
        entry: &SpeechModelEntry,
        runtime: &Runtime,
        report: LoadReport<'_>,
    ) -> Result<Self, String> {
        match (entry.family, runtime.backend) {
            (SpeechModelFamily::Supertonic, backend) => {
                report(0.1, "weights");
                let synthesizer: Box<dyn Synthesizer> = match backend {
                    Backend::Cpu => Box::new(InAppSynthesizer::load(dir)?),
                    Backend::DirectMl => Box::new(EngineSynthesizer::start(
                        &voice_start(dir, runtime)?,
                        report,
                    )?),
                    other => return Err(format!("{} does not speak on {other:?}", entry.title)),
                };

                SupertonicVoice::new(entry, synthesizer).map(Self::Supertonic)
            }
            (SpeechModelFamily::OmniVoice, Backend::Cuda | Backend::Metal) => {
                VoiceProcess::start(&OMNI_ENGINE, dir, report).map(|process| Self::Process {
                    process,
                    feeling: true,
                })
            }
            (SpeechModelFamily::OmniVoice, other) => {
                Err(format!("{} does not speak on {other:?}", entry.title))
            }
            (
                SpeechModelFamily::NemoTransducer
                | SpeechModelFamily::Whisper
                | SpeechModelFamily::WhisperEar
                | SpeechModelFamily::SileroVad
                | SpeechModelFamily::QwenTitles,
                _,
            ) => Err("this model is not a voice".into()),
        }
    }

    /// In one part or in several.
    pub fn speak(
        &self,
        speech: &Speech<'_>,
        on_part: &mut dyn FnMut(Vec<u8>),
    ) -> Result<(), String> {
        match self {
            Self::Supertonic(voice) => {
                let utterance = voice.speak(speech)?;
                let mut part = Vec::with_capacity(4 + utterance.samples.len() * 4);
                part.extend_from_slice(&utterance.sample_rate.to_le_bytes());

                for sample in utterance.samples {
                    part.extend_from_slice(&sample.to_le_bytes());
                }

                on_part(part);

                Ok(())
            }
            // A voice asked to speak faster than its own pace squeezes the sentence into less time and drops
            // words (measured on OmniVoice at x1.5: a word lost its last syllable); it speaks at its
            // pace and each part is made faster here, at the same pitch. A slower pace is the engine's own.
            Self::Process { process, feeling } => process.speak(
                &EngineLine {
                    text: speech.text,
                    speaker: &engine_speaker(speech.voice),
                    language: speech.language,
                    emotion: speech.emotion.filter(|_| *feeling),
                    speed: feeling.then_some(speech.speed.min(1.0)),
                },
                &mut |part| on_part(shaped(part, speech.pitch, speech.speed)),
            ),
        }
    }

    /// OmniVoice otherwise makes a voice's moods on its first line; nothing waits for it.
    pub fn prepare(&self, voice: &SpeechVoice) {
        if let Self::Process {
            process,
            feeling: true,
        } = self
        {
            let _ = process.prepare(&engine_speaker(voice));
        }
    }

    /// A sentence synthesized at once is over before it could be stopped.
    pub fn cancel(&self) {
        if let Self::Process { process, .. } = self {
            process.cancel();
        }
    }

    /// OmniVoice: another such model makes room for it. Supertonic on DirectML takes half a gigabyte and stays.
    pub fn on_gpu(&self) -> bool {
        matches!(self, Self::Process { .. })
    }

    pub fn usable(&self) -> bool {
        match self {
            Self::Supertonic(voice) => voice.usable(),
            Self::Process { process, .. } => process.alive(),
        }
    }
}

/// Raised (or lowered) first, then made faster; at the voice's own pitch and pace or slower, as it is. An engine
/// sends a sentence as one part, so a pitch never changes mid-sentence.
fn shaped(part: Vec<u8>, pitch: f32, speed: f32) -> Vec<u8> {
    let unchanged = (pitch - 1.0).abs() < f32::EPSILON;

    if (speed <= 1.0 && unchanged) || part.len() < 4 {
        return part;
    }

    let rate = u32::from_le_bytes([part[0], part[1], part[2], part[3]]);
    let samples: Vec<f32> = part[4..]
        .chunks_exact(4)
        .map(|bytes| f32::from_le_bytes([bytes[0], bytes[1], bytes[2], bytes[3]]))
        .collect();
    let voiced = stretch::raised(&samples, rate, pitch);
    let fast = stretch::faster(&voiced, rate, speed.max(1.0));
    let mut out = Vec::with_capacity(4 + fast.len() * 4);

    out.extend_from_slice(&rate.to_le_bytes());

    for sample in fast {
        out.extend_from_slice(&sample.to_le_bytes());
    }

    out
}

/// `Uncle Fu` is `uncle_fu`.
fn engine_speaker(voice: &SpeechVoice) -> String {
    voice.name.to_lowercase().replace(' ', "_")
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn an_engine_part_is_made_faster_in_its_own_format() {
        let samples: Vec<f32> = (0..24_000)
            .map(|index| (index as f32 * 0.05).sin() * 0.3)
            .collect();
        let mut part = 24_000u32.to_le_bytes().to_vec();

        for sample in &samples {
            part.extend_from_slice(&sample.to_le_bytes());
        }

        assert_eq!(shaped(part.clone(), 1.0, 1.0), part);

        let fast = shaped(part.clone(), 1.0, 1.5);

        assert_eq!(&fast[..4], &24_000u32.to_le_bytes());
        assert_eq!((fast.len() - 4) / 4, 16_000);

        let deep = shaped(part, 0.7, 1.0);
        let kept = (deep.len() - 4) as f32 / 4.0 / 24_000.0;

        assert!((kept - 1.0).abs() < 0.03, "length ratio {kept}");
    }
}
