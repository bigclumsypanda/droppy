//! Greedy decoding as in OpenAI's reference (no timestamps, no sampling), after candle's Whisper example. Non-speech is
//! dropped three ways: audio too quiet is not decoded, the reference's own no-speech test, and known phantom lines
//! (`phantoms`).

use std::path::Path;
use std::time::Instant;

use anyhow::{Context, Error, Result};
use candle_core::{Device, IndexOp, Tensor, D};
use candle_nn::ops::softmax;
use candle_nn::VarBuilder;
use candle_transformers::models::whisper::{self as m, audio, model::Whisper, Config};
use serde::Deserialize;
use tokenizers::Tokenizer;

use crate::phantoms::is_phantom;

/// Kept to the ones the app offers, so a short noisy phrase is not heard as Welsh.
const LANGUAGES: &[&str] = &[
    "ru", "en", "uk", "be", "kk", "de", "fr", "es", "it", "pt", "pl", "cs", "nl", "sv", "fi", "tr",
    "el", "he", "ar", "hi", "zh", "ja", "ko",
];

/// A tenth of a second.
const SHORTEST_PHRASE: usize = 1_600;

/// Audio whose loudest moment is under this is not a voice at a microphone.
const QUIETEST_VOICE: f32 = 0.01;

#[derive(Deserialize)]
struct Generation {
    /// Tokens that are never part of a transcript (symbols, speaker marks, control tokens).
    #[serde(default)]
    suppress_tokens: Vec<u32>,
}

struct Marks {
    start: u32,
    transcribe: u32,
    no_timestamps: u32,
    end: u32,
    no_speech: u32,
}

struct Decoded {
    text: String,
    /// 0..1.
    no_speech: f64,
    /// The mean log-probability of the tokens it chose.
    confidence: f64,
}

pub struct Ear {
    model: Whisper,
    tokenizer: Tokenizer,
    device: Device,
    mel_filters: Vec<f32>,
    /// Added to the logits: minus infinity for the tokens Whisper never says.
    suppress: Tensor,
    marks: Marks,
    languages: Vec<(&'static str, u32)>,
}

impl Ear {
    pub fn load(dir: &Path) -> Result<Self> {
        let device = gpu()?;
        let config: Config = serde_json::from_str(
            &std::fs::read_to_string(dir.join("config.json"))
                .context("the model has no config.json")?,
        )?;
        let tokenizer = Tokenizer::from_file(dir.join("tokenizer.json")).map_err(Error::msg)?;
        let weights = dir.join("model.safetensors");
        // The weights are mapped from the file, which nothing else writes while the engine runs.
        let builder =
            unsafe { VarBuilder::from_mmaped_safetensors(&[weights], m::DTYPE, &device)? };
        // Newer models list the tokens to leave out with their generation settings, older ones in the config.
        let generation: Generation = std::fs::read_to_string(dir.join("generation_config.json"))
            .ok()
            .and_then(|text| serde_json::from_str(&text).ok())
            .unwrap_or(Generation {
                suppress_tokens: Vec::new(),
            });
        let suppress: Vec<f32> = (0..config.vocab_size as u32)
            .map(|token| {
                if config.suppress_tokens.contains(&token)
                    || generation.suppress_tokens.contains(&token)
                {
                    f32::NEG_INFINITY
                } else {
                    0.0
                }
            })
            .collect();
        let marks = Marks {
            start: token(&tokenizer, m::SOT_TOKEN)?,
            transcribe: token(&tokenizer, m::TRANSCRIBE_TOKEN)?,
            no_timestamps: token(&tokenizer, m::NO_TIMESTAMPS_TOKEN)?,
            end: token(&tokenizer, m::EOT_TOKEN)?,
            no_speech: m::NO_SPEECH_TOKENS
                .iter()
                .find_map(|name| token(&tokenizer, name).ok())
                .context("the tokenizer has no no-speech token")?,
        };
        let languages = LANGUAGES
            .iter()
            .filter_map(|code| Some((*code, token(&tokenizer, &format!("<|{code}|>")).ok()?)))
            .collect();

        Ok(Self {
            mel_filters: mel_filters(config.num_mel_bins)?,
            suppress: Tensor::new(suppress.as_slice(), &device)?,
            model: Whisper::load(&builder, config)?,
            tokenizer,
            device,
            marks,
            languages,
        })
    }

    /// `None`: the language the phrase sounds like. Empty for what the model takes for no speech.
    pub fn hear(&mut self, samples: &[f32], language: Option<&str>) -> Result<String> {
        let loudest = samples
            .iter()
            .fold(0.0_f32, |peak, sample| peak.max(sample.abs()));

        if samples.len() < SHORTEST_PHRASE || loudest < QUIETEST_VOICE {
            return Ok(String::new());
        }

        let started = Instant::now();
        let features = self.listen(samples)?;
        let (code, language) = match language {
            Some(code) => (code, self.language(code)?),
            None => self.detect(&features)?,
        };
        let decoded = self.decode(&features, language)?;
        let silence = decoded.no_speech > m::NO_SPEECH_THRESHOLD
            || decoded.confidence < m::LOGPROB_THRESHOLD
            || is_phantom(&decoded.text);

        eprintln!(
            "ear: {:.1}s of audio in {:.2}s [{code}] no-speech {:.2} confidence {:.2}{} {}",
            samples.len() as f32 / m::SAMPLE_RATE as f32,
            started.elapsed().as_secs_f32(),
            decoded.no_speech,
            decoded.confidence,
            if silence { " (dropped)" } else { "" },
            decoded.text
        );

        Ok(if silence { String::new() } else { decoded.text })
    }

    fn listen(&mut self, samples: &[f32]) -> Result<Tensor> {
        let bins = self.model.config.num_mel_bins;
        let mel = audio::pcm_to_mel(&self.model.config, samples, &self.mel_filters);
        let frames = mel.len() / bins;
        let mel = Tensor::from_vec(mel, (1, bins, frames), &self.device)?.narrow(
            2,
            0,
            frames.min(m::N_FRAMES),
        )?;

        Ok(self.model.encoder.forward(&mel, true)?)
    }

    fn language(&self, code: &str) -> Result<u32> {
        self.languages
            .iter()
            .find(|(known, _)| *known == code)
            .map(|(_, token)| *token)
            .with_context(|| format!("the ear is not told to expect {code}"))
    }

    fn detect(&mut self, features: &Tensor) -> Result<(&'static str, u32)> {
        let start = Tensor::new(&[[self.marks.start]], &self.device)?;
        let seen = self.model.decoder.forward(&start, features, true)?;
        let logits: Vec<f32> = self
            .model
            .decoder
            .final_linear(&seen.i(..1)?)?
            .i(0)?
            .i(0)?
            .to_vec1()?;

        self.languages
            .iter()
            .copied()
            .max_by(|(_, left), (_, right)| {
                logits[*left as usize].total_cmp(&logits[*right as usize])
            })
            .context("the ear knows no language")
    }

    fn decode(&mut self, features: &Tensor, language: u32) -> Result<Decoded> {
        let prompt = [
            self.marks.start,
            language,
            self.marks.transcribe,
            self.marks.no_timestamps,
        ];
        let mut tokens = prompt.to_vec();
        let mut no_speech = 0.0;
        let mut log_probability = 0.0;
        let longest = self.model.config.max_target_positions / 2;

        for step in 0..longest {
            let so_far = Tensor::new(tokens.as_slice(), &self.device)?.unsqueeze(0)?;
            let seen = self.model.decoder.forward(&so_far, features, step == 0)?;

            if step == 0 {
                // Whether there is speech at all is read where the transcript starts.
                let first = self.model.decoder.final_linear(&seen.i(..1)?)?.i(0)?.i(0)?;
                no_speech = f64::from(
                    softmax(&first, 0)?
                        .i(self.marks.no_speech as usize)?
                        .to_scalar::<f32>()?,
                );
            }

            let (_, length, _) = seen.dims3()?;
            let logits = self
                .model
                .decoder
                .final_linear(&seen.i((..1, length - 1..))?)?
                .i(0)?
                .i(0)?
                .broadcast_add(&self.suppress)?;
            let next = logits.argmax(D::Minus1)?.to_scalar::<u32>()?;

            if next == self.marks.end {
                break;
            }

            log_probability += f64::from(
                softmax(&logits, D::Minus1)?
                    .i(next as usize)?
                    .to_scalar::<f32>()?,
            )
            .ln();
            tokens.push(next);
        }

        let said = &tokens[prompt.len()..];
        let text = self.tokenizer.decode(said, true).map_err(Error::msg)?;

        Ok(Decoded {
            text: text.trim().to_string(),
            no_speech,
            confidence: log_probability / said.len().max(1) as f64,
        })
    }
}

fn token(tokenizer: &Tokenizer, name: &str) -> Result<u32> {
    tokenizer
        .token_to_id(name)
        .with_context(|| format!("the tokenizer has no {name}"))
}

/// From candle's Whisper example.
fn mel_filters(bins: usize) -> Result<Vec<f32>> {
    let bytes: &[u8] = match bins {
        80 => include_bytes!("melfilters.bytes"),
        128 => include_bytes!("melfilters128.bytes"),
        other => anyhow::bail!("a model of {other} mel bins is not known"),
    };
    let mut filters = vec![0_f32; bytes.len() / 4];
    <byteorder::LittleEndian as byteorder::ByteOrder>::read_f32_into(bytes, &mut filters);

    Ok(filters)
}

fn gpu() -> Result<Device> {
    #[cfg(target_os = "macos")]
    return Device::new_metal(0).context("no Metal device for the ear");

    #[cfg(not(target_os = "macos"))]
    return Device::new_cuda(0).context("no CUDA device for the ear");
}

#[cfg(test)]
mod tests {
    use super::mel_filters;

    #[test]
    fn the_filter_banks_of_both_model_sizes_are_built_in() {
        // 201 frequency bins for each mel bin.
        assert_eq!(mel_filters(80).unwrap().len(), 80 * 201);
        assert_eq!(mel_filters(128).unwrap().len(), 128 * 201);
        assert!(mel_filters(64).is_err());
    }
}
