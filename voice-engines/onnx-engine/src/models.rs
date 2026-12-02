use std::collections::HashMap;

use anyhow::{anyhow, Result};
use sherpa_onnx::{
    GenerationConfig, OfflineRecognizer, OfflineRecognizerConfig, OfflineTransducerModelConfig,
    OfflineTts, OfflineTtsConfig, OfflineTtsModelConfig, OfflineTtsSupertonicModelConfig,
    OfflineWhisperModelConfig,
};

use crate::spec::{Model, Spec};

const SAMPLE_RATE: i32 = 16_000;

pub enum Loaded {
    Ear(Ear),
    Voice(Voice),
}

pub struct Ear {
    recognizer: OfflineRecognizer,
    options: HashMap<String, String>,
}

impl Ear {
    pub fn hear(&self, samples: &[f32]) -> String {
        if samples.is_empty() {
            return String::new();
        }

        let stream = self.recognizer.create_stream();

        for (key, value) in &self.options {
            stream.set_option(key, value);
        }

        stream.accept_waveform(SAMPLE_RATE, samples);
        self.recognizer.decode(&stream);

        stream
            .get_result()
            .map(|result| result.text.trim().to_string())
            .unwrap_or_default()
    }
}

pub struct Voice {
    tts: OfflineTts,
    steps: i32,
}

impl Voice {
    /// Its own silence and pace: the app trims and paces it.
    pub fn speak(
        &self,
        text: &str,
        style: i32,
        language: &str,
        speed: f32,
    ) -> Result<(Vec<f32>, u32)> {
        let config = GenerationConfig {
            sid: style,
            num_steps: self.steps,
            speed,
            extra: Some(HashMap::from([(
                "lang".to_string(),
                serde_json::Value::String(language.to_string()),
            )])),
            ..Default::default()
        };
        let audio = self
            .tts
            .generate_with_config(text, &config, None::<fn(&[f32], f32) -> bool>)
            .ok_or_else(|| anyhow!("the voice produced no audio"))?;

        Ok((audio.samples().to_vec(), audio.sample_rate() as u32))
    }
}

/// DirectML's adapter is not set here: sherpa-onnx reads it with its C runtime's `getenv`, which sees only the
/// environment the process started with, so the app sets `SHERPA_ONNX_DML_DEVICE_ID` when it starts the engine.
pub fn load(spec: Spec) -> Result<Loaded> {
    match spec.model {
        Model::Transducer {
            encoder,
            decoder,
            joiner,
            tokens,
        } => {
            let mut config = OfflineRecognizerConfig::default();
            config.model_config.transducer = OfflineTransducerModelConfig {
                encoder: Some(encoder),
                decoder: Some(decoder),
                joiner: Some(joiner),
            };
            config.model_config.model_type = Some("nemo_transducer".into());

            recognizer(config, tokens, &spec.provider, spec.threads, HashMap::new())
        }
        Model::Whisper {
            encoder,
            decoder,
            tokens,
            language,
            options,
        } => {
            let mut config = OfflineRecognizerConfig::default();
            config.model_config.whisper = OfflineWhisperModelConfig {
                encoder: Some(encoder),
                decoder: Some(decoder),
                language,
                task: Some("transcribe".into()),
                ..Default::default()
            };

            recognizer(config, tokens, &spec.provider, spec.threads, options)
        }
        Model::Supertonic {
            duration_predictor,
            text_encoder,
            vector_estimator,
            vocoder,
            tts_json,
            unicode_indexer,
            voice_style,
            steps,
        } => {
            let config = OfflineTtsConfig {
                model: OfflineTtsModelConfig {
                    supertonic: OfflineTtsSupertonicModelConfig {
                        duration_predictor: Some(duration_predictor),
                        text_encoder: Some(text_encoder),
                        vector_estimator: Some(vector_estimator),
                        vocoder: Some(vocoder),
                        tts_json: Some(tts_json),
                        unicode_indexer: Some(unicode_indexer),
                        voice_style: Some(voice_style),
                    },
                    num_threads: spec.threads,
                    provider: Some(spec.provider),
                    ..Default::default()
                },
                ..Default::default()
            };
            let tts = OfflineTts::create(&config)
                .ok_or_else(|| anyhow!("the voice could not be loaded"))?;

            Ok(Loaded::Voice(Voice { tts, steps }))
        }
    }
}

fn recognizer(
    mut config: OfflineRecognizerConfig,
    tokens: String,
    provider: &str,
    threads: i32,
    options: HashMap<String, String>,
) -> Result<Loaded> {
    config.model_config.tokens = Some(tokens);
    config.model_config.num_threads = threads;
    config.model_config.provider = Some(provider.to_string());
    let recognizer = OfflineRecognizer::create(&config)
        .ok_or_else(|| anyhow!("the recognizer could not be loaded"))?;

    Ok(Loaded::Ear(Ear {
        recognizer,
        options,
    }))
}
