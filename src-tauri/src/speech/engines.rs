//! Files are found by name, so a release renaming `encoder.int8.onnx` to `encoder.onnx` still loads. Supertonic is
//! in `supertonic`.

use std::path::{Path, PathBuf};
use std::time::{Duration, Instant};

use sherpa_onnx::{
    OfflineRecognizer, OfflineRecognizerConfig, OfflineTransducerModelConfig,
    OfflineWhisperModelConfig, SileroVadModelConfig, VadModelConfig, VoiceActivityDetector,
};

use super::catalog::SpeechModelFamily;
use super::recognizers::Hearing;

pub const RECOGNIZER_SAMPLE_RATE: i32 = 16_000;

/// Synthesis and recognition rarely overlap.
pub const MODEL_THREADS: i32 = 4;

/// Options every Whisper stream is given, inside the app or in the DirectML engine: Whisper stops a decode at
/// `max_tokens_per_second` tokens per second of audio, and its own limit (6) cuts fast Russian short, where a word
/// takes several tokens.
pub const WHISPER_OPTIONS: &[(&str, &str)] = &[("max_tokens_per_second", "12")];

pub struct SherpaRecognizer {
    inner: OfflineRecognizer,
    whisper: bool,
}

impl SherpaRecognizer {
    /// `language`: what Whisper is told to expect; `None` detects every phrase's.
    pub fn load(
        dir: &Path,
        family: SpeechModelFamily,
        language: Option<&str>,
    ) -> Result<Self, String> {
        let mut config = OfflineRecognizerConfig::default();
        config.model_config.num_threads = MODEL_THREADS;

        match family {
            SpeechModelFamily::NemoTransducer => {
                config.model_config.transducer = OfflineTransducerModelConfig {
                    encoder: Some(path_text(&prefer_int8(dir, "encoder")?)),
                    decoder: Some(path_text(&prefer_int8(dir, "decoder")?)),
                    joiner: Some(path_text(&prefer_int8(dir, "joiner")?)),
                };
                config.model_config.model_type = Some("nemo_transducer".into());
            }
            SpeechModelFamily::Whisper => {
                config.model_config.whisper = OfflineWhisperModelConfig {
                    encoder: Some(path_text(&prefer_int8(dir, "encoder")?)),
                    decoder: Some(path_text(&prefer_int8(dir, "decoder")?)),
                    language: language.map(str::to_owned),
                    task: Some("transcribe".into()),
                    ..Default::default()
                };
            }
            SpeechModelFamily::SileroVad
            | SpeechModelFamily::Supertonic
            | SpeechModelFamily::OmniVoice
            | SpeechModelFamily::WhisperEar
            | SpeechModelFamily::QwenTitles => {
                return Err("this model is not a recognizer".into());
            }
        }

        config.model_config.tokens = Some(path_text(&find_file(dir, |name| {
            name.ends_with("tokens.txt")
        })?));

        let inner =
            OfflineRecognizer::create(&config).ok_or("the recognizer could not be loaded")?;

        Ok(Self {
            inner,
            whisper: family == SpeechModelFamily::Whisper,
        })
    }
}

impl Hearing for SherpaRecognizer {
    fn timed(&self, samples: &[f32]) -> (String, Duration) {
        if samples.is_empty() {
            return (String::new(), Duration::ZERO);
        }

        let started = Instant::now();
        let stream = self.inner.create_stream();

        if self.whisper {
            for (key, value) in WHISPER_OPTIONS {
                stream.set_option(key, value);
            }
        }

        stream.accept_waveform(RECOGNIZER_SAMPLE_RATE, samples);
        self.inner.decode(&stream);

        let text = stream
            .get_result()
            .map(|result| result.text.trim().to_string())
            .unwrap_or_default();

        (text, started.elapsed())
    }

    fn usable(&self) -> bool {
        true
    }
}

pub fn voice_activity_detector(dir: &Path) -> Result<VoiceActivityDetector, String> {
    let config = VadModelConfig {
        silero_vad: SileroVadModelConfig {
            model: Some(path_text(&find_file(dir, |name| name.ends_with(".onnx"))?)),
            threshold: 0.5,
            min_silence_duration: 0.45,
            min_speech_duration: 0.2,
            window_size: 512,
            max_speech_duration: 25.0,
        },
        sample_rate: RECOGNIZER_SAMPLE_RATE,
        num_threads: 1,
        ..Default::default()
    };

    VoiceActivityDetector::create(&config, 60.0)
        .ok_or_else(|| "the voice activity detector could not be loaded".into())
}

/// With any prefix (`turbo-encoder`).
pub fn prefer_int8(dir: &Path, part: &str) -> Result<PathBuf, String> {
    find_file(dir, |name| {
        name.contains(part) && name.ends_with(".int8.onnx")
    })
    .or_else(|_| find_file(dir, |name| name.contains(part) && name.ends_with(".onnx")))
}

pub fn find_file(dir: &Path, wanted: impl Fn(&str) -> bool) -> Result<PathBuf, String> {
    let mut matches: Vec<PathBuf> = std::fs::read_dir(dir)
        .map_err(|error| format!("cannot read {}: {error}", dir.display()))?
        .flatten()
        .map(|entry| entry.path())
        .filter(|path| path.is_file())
        .filter(|path| {
            path.file_name()
                .and_then(|name| name.to_str())
                .is_some_and(&wanted)
        })
        .collect();
    matches.sort();

    matches
        .into_iter()
        .next()
        .ok_or_else(|| format!("the model in {} is incomplete", dir.display()))
}

pub fn path_text(path: &Path) -> String {
    path.to_string_lossy().into_owned()
}
