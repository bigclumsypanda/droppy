//! Wherever it runs, the silence the model puts around a sentence is cut (captions are timed against the audio), a
//! cartoon voice is raised, and a faster pace is made after it.

use std::collections::HashMap;
use std::path::Path;
use std::sync::LazyLock;

use regex::Regex;
use sherpa_onnx::{
    GenerationConfig, OfflineTts, OfflineTtsConfig, OfflineTtsModelConfig,
    OfflineTtsSupertonicModelConfig,
};

use super::catalog::{SpeechModelEntry, SpeechModelFamily};
use super::engine_process::{EngineStart, LoadReport};
use super::engines::{find_file, path_text, prefer_int8, MODEL_THREADS};
use super::onnx_process::ONNX_ENGINE;
use super::stretch;
use super::voice_process::{EngineLine, VoiceProcess};
use super::voices::Speech;

/// More is cleaner and slower; eight keeps a sentence well under a second on a desktop CPU.
pub const VOICE_STEPS: i32 = 8;

/// Its makers' default: the model's own pace reads a little slow. Faster than this it swallows words, so a faster
/// pace is made after it.
const VOICE_PACE: f32 = 1.05;

/// A sound in the words (`[laughter]`) is OmniVoice's; Supertonic would read it out.
static SOUND_TAG: LazyLock<Regex> =
    LazyLock::new(|| Regex::new(r"\s*\[[a-z]+(?:-[a-z]+)*\]").expect("a valid pattern"));

/// When a voice does not speak the language asked for.
const FALLBACK_LANGUAGE: &str = "en";

/// At an utterance's edges.
const SILENCE_LEVEL: f32 = 0.012;

/// Seconds.
const KEPT_LEAD_SECONDS: f32 = 0.03;
const KEPT_TAIL_SECONDS: f32 = 0.16;

pub struct Utterance {
    pub samples: Vec<f32>,
    pub sample_rate: u32,
}

pub trait Synthesizer: Send + Sync {
    fn generate(
        &self,
        text: &str,
        style: i32,
        language: &str,
        pace: f32,
    ) -> Result<Utterance, String>;

    /// An engine process may have stopped.
    fn usable(&self) -> bool;
}

pub struct SupertonicFiles {
    pub duration_predictor: String,
    pub text_encoder: String,
    pub vector_estimator: String,
    pub vocoder: String,
    pub tts_json: String,
    pub unicode_indexer: String,
    pub voice_style: String,
}

pub fn supertonic_files(dir: &Path) -> Result<SupertonicFiles, String> {
    Ok(SupertonicFiles {
        duration_predictor: path_text(&prefer_int8(dir, "duration_predictor")?),
        text_encoder: path_text(&prefer_int8(dir, "text_encoder")?),
        vector_estimator: path_text(&prefer_int8(dir, "vector_estimator")?),
        vocoder: path_text(&prefer_int8(dir, "vocoder")?),
        tts_json: path_text(&find_file(dir, |name| name == "tts.json")?),
        unicode_indexer: path_text(&find_file(dir, |name| name == "unicode_indexer.bin")?),
        voice_style: path_text(&find_file(dir, |name| name == "voice.bin")?),
    })
}

pub struct InAppSynthesizer {
    tts: OfflineTts,
}

impl InAppSynthesizer {
    pub fn load(dir: &Path) -> Result<Self, String> {
        let files = supertonic_files(dir)?;
        let config = OfflineTtsConfig {
            model: OfflineTtsModelConfig {
                supertonic: OfflineTtsSupertonicModelConfig {
                    duration_predictor: Some(files.duration_predictor),
                    text_encoder: Some(files.text_encoder),
                    vector_estimator: Some(files.vector_estimator),
                    vocoder: Some(files.vocoder),
                    tts_json: Some(files.tts_json),
                    unicode_indexer: Some(files.unicode_indexer),
                    voice_style: Some(files.voice_style),
                },
                num_threads: MODEL_THREADS,
                ..Default::default()
            },
            ..Default::default()
        };
        let tts = OfflineTts::create(&config).ok_or("the voice could not be loaded")?;

        Ok(Self { tts })
    }
}

impl Synthesizer for InAppSynthesizer {
    fn generate(
        &self,
        text: &str,
        style: i32,
        language: &str,
        pace: f32,
    ) -> Result<Utterance, String> {
        let config = GenerationConfig {
            sid: style,
            num_steps: VOICE_STEPS,
            speed: pace,
            extra: Some(HashMap::from([(
                "lang".to_string(),
                serde_json::Value::String(language.to_string()),
            )])),
            ..Default::default()
        };
        let audio = self
            .tts
            .generate_with_config(text, &config, None::<fn(&[f32], f32) -> bool>)
            .ok_or("the voice produced no audio")?;

        Ok(Utterance {
            samples: audio.samples().to_vec(),
            sample_rate: audio.sample_rate() as u32,
        })
    }

    fn usable(&self) -> bool {
        true
    }
}

pub struct EngineSynthesizer {
    process: VoiceProcess,
}

impl EngineSynthesizer {
    pub fn start(start: &EngineStart, report: LoadReport<'_>) -> Result<Self, String> {
        Ok(Self {
            process: VoiceProcess::start_with(&ONNX_ENGINE, start, report)?,
        })
    }
}

impl Synthesizer for EngineSynthesizer {
    fn generate(
        &self,
        text: &str,
        style: i32,
        language: &str,
        pace: f32,
    ) -> Result<Utterance, String> {
        let mut samples = Vec::new();
        let mut sample_rate = 0;
        let style = style.to_string();

        self.process.speak(
            &EngineLine {
                text,
                speaker: &style,
                language,
                emotion: None,
                speed: Some(pace),
            },
            &mut |part| {
                if part.len() >= 4 {
                    sample_rate = u32::from_le_bytes([part[0], part[1], part[2], part[3]]);
                    samples.extend(
                        part[4..].chunks_exact(4).map(|bytes| {
                            f32::from_le_bytes([bytes[0], bytes[1], bytes[2], bytes[3]])
                        }),
                    );
                }
            },
        )?;

        if sample_rate == 0 {
            return Err("the voice produced no audio".into());
        }

        Ok(Utterance {
            samples,
            sample_rate,
        })
    }

    fn usable(&self) -> bool {
        self.process.alive()
    }
}

pub struct SupertonicVoice {
    synthesizer: Box<dyn Synthesizer>,
    languages: &'static [&'static str],
}

impl SupertonicVoice {
    pub fn new(
        entry: &SpeechModelEntry,
        synthesizer: Box<dyn Synthesizer>,
    ) -> Result<Self, String> {
        if entry.family != SpeechModelFamily::Supertonic {
            return Err("this model is not a voice".into());
        }

        Ok(Self {
            synthesizer,
            languages: entry.languages,
        })
    }

    /// Captions are timed against the audio, so it starts with the first word.
    pub fn speak(&self, speech: &Speech<'_>) -> Result<Utterance, String> {
        let text = without_sounds(speech.text);

        if text.is_empty() {
            return Ok(Utterance {
                samples: Vec::new(),
                sample_rate: 44_100,
            });
        }

        let language = if self.languages.contains(&speech.language) {
            speech.language
        } else {
            FALLBACK_LANGUAGE
        };
        let pace = (speech.speed.min(1.0) * VOICE_PACE).clamp(0.5, 2.0);
        let audio = self
            .synthesizer
            .generate(&text, speech.voice.style, language, pace)?;
        let spoken = trim_silence(&audio.samples, audio.sample_rate);
        // Raised before it is made faster.
        let voiced = stretch::raised(spoken, audio.sample_rate, speech.voice.pitch * speech.pitch);

        Ok(Utterance {
            samples: stretch::faster(&voiced, audio.sample_rate, speech.speed.max(1.0)),
            sample_rate: audio.sample_rate,
        })
    }

    pub fn usable(&self) -> bool {
        self.synthesizer.usable()
    }
}

fn without_sounds(text: &str) -> String {
    SOUND_TAG.replace_all(text, "").trim().to_string()
}

/// But for a breath at each end; all-silent audio stays as it is.
fn trim_silence(samples: &[f32], sample_rate: u32) -> &[f32] {
    let Some(first) = samples
        .iter()
        .position(|sample| sample.abs() > SILENCE_LEVEL)
    else {
        return samples;
    };
    let last = samples
        .iter()
        .rposition(|sample| sample.abs() > SILENCE_LEVEL)
        .unwrap_or(first);
    let lead = (KEPT_LEAD_SECONDS * sample_rate as f32) as usize;
    let tail = (KEPT_TAIL_SECONDS * sample_rate as f32) as usize;
    let start = first.saturating_sub(lead);
    let end = (last + 1 + tail).min(samples.len());

    &samples[start..end]
}

#[cfg(test)]
mod tests {
    use super::{trim_silence, without_sounds};

    #[test]
    fn sounds_are_not_read_out() {
        assert_eq!(
            without_sounds("[sigh] Okay. That is funny [laughter] indeed."),
            "Okay. That is funny indeed."
        );
        assert_eq!(without_sounds("[surprise-oh]"), "");
        assert_eq!(without_sounds("See [1] and [Note]."), "See [1] and [Note].");
    }

    #[test]
    fn silence_around_speech_is_cut_to_a_breath() {
        let rate = 1000;
        let mut samples = vec![0.0_f32; 600];
        samples.extend(std::iter::repeat_n(0.5, 400));
        samples.extend(std::iter::repeat_n(0.001, 700));

        let trimmed = trim_silence(&samples, rate);

        // 30 ms kept before the first sound, 160 ms after the last.
        assert_eq!(trimmed.len(), 30 + 400 + 160);
        assert_eq!(trimmed[29], 0.0);
        assert_eq!(trimmed[30], 0.5);
    }

    #[test]
    fn short_edges_and_silence_are_left_alone() {
        let speech = [0.4_f32, 0.5, 0.4];
        assert_eq!(trim_silence(&speech, 1000), &speech);

        let silence = [0.0_f32; 50];
        assert_eq!(trim_silence(&silence, 1000).len(), 50);
        assert!(trim_silence(&[], 1000).is_empty());
    }
}
