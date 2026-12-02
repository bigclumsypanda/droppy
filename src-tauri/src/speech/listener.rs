//! The phrase still being spoken is recognized again every few hundred milliseconds as a partial: offline models
//! have no streaming mode.

use std::collections::VecDeque;
use std::sync::Arc;

use serde::Serialize;
use sherpa_onnx::VoiceActivityDetector;

use super::engines::RECOGNIZER_SAMPLE_RATE;
use super::recognizers::Recognizer;

/// So a phrase's first syllable is not cut: the detector needs a quarter second to notice speech, and chunks arrive
/// in batches of up to half a second when the recognizer is busy.
const PRE_ROLL_SAMPLES: usize = (RECOGNIZER_SAMPLE_RATE as usize) * 9 / 10;

const PARTIAL_STEP_SAMPLES: usize = (RECOGNIZER_SAMPLE_RATE as usize) * 2 / 5;

/// A slow recognizer waits for this much new speech per second its last partial took, so partials never take more
/// than about half of the time.
const PARTIAL_STEP_PER_DECODE_SECOND: f32 = RECOGNIZER_SAMPLE_RATE as f32;

#[derive(Debug, Default, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ListenUpdate {
    pub finals: Vec<String>,
    /// `None` when nothing new.
    pub partial: Option<String>,
    pub speaking: bool,
    /// 0..1, for the microphone visual.
    pub level: f32,
}

pub struct ListenSession {
    recognizer: Arc<Recognizer>,
    detector: VoiceActivityDetector,
    pre_roll: VecDeque<f32>,
    live: Vec<f32>,
    recognized_up_to: usize,
    /// In samples.
    partial_step: usize,
    speaking: bool,
    /// Partials are for the microphone; the computer's sound needs only finished phrases, at a fraction of the work.
    partials: bool,
    /// Of the phrase being said, the samples a `cut` already recognized.
    cut: usize,
}

impl ListenSession {
    pub fn new(recognizer: Arc<Recognizer>, detector: VoiceActivityDetector) -> Self {
        Self::with_partials(recognizer, detector, true)
    }

    /// The computer's sound in observer mode.
    pub fn finals_only(recognizer: Arc<Recognizer>, detector: VoiceActivityDetector) -> Self {
        Self::with_partials(recognizer, detector, false)
    }

    fn with_partials(
        recognizer: Arc<Recognizer>,
        detector: VoiceActivityDetector,
        partials: bool,
    ) -> Self {
        Self {
            recognizer,
            detector,
            pre_roll: VecDeque::with_capacity(PRE_ROLL_SAMPLES),
            live: Vec::new(),
            recognized_up_to: 0,
            partial_step: PARTIAL_STEP_SAMPLES,
            speaking: false,
            partials,
            cut: 0,
        }
    }

    pub fn is_microphone(&self) -> bool {
        self.partials
    }

    pub fn speaking(&self) -> bool {
        self.speaking
    }

    /// A phrase that runs on is handed over in pieces; when it ends, only what came after the cut is recognized. Empty
    /// while nothing is being said.
    pub fn cut(&mut self) -> String {
        if !self.speaking || self.live.len() <= self.cut {
            return String::new();
        }

        let text = self.recognizer.transcribe(&self.live[self.cut..]);
        self.cut = self.live.len();

        text
    }

    /// 16 kHz mono.
    pub fn feed(&mut self, samples: &[f32]) -> ListenUpdate {
        let mut update = ListenUpdate {
            level: loudness(samples),
            ..Default::default()
        };

        self.detector.accept_waveform(samples);
        let detected = self.detector.detected();

        if detected && !self.speaking {
            self.live = self.pre_roll.iter().copied().collect();
            self.recognized_up_to = 0;
            self.cut = 0;
        }

        if detected {
            self.live.extend_from_slice(samples);
        } else {
            self.remember_pre_roll(samples);
        }

        self.speaking = detected;
        update.finals = self.finished_phrases();

        // A phrase ended: what is live now belongs to the next one only.
        if !update.finals.is_empty() {
            self.live = if detected {
                samples.to_vec()
            } else {
                Vec::new()
            };
            self.recognized_up_to = 0;
            self.cut = 0;
        }

        if self.partials && detected && self.live.len() >= self.recognized_up_to + self.partial_step
        {
            self.recognized_up_to = self.live.len();
            let (text, took) = self.recognizer.timed(&self.live);
            self.partial_step = partial_step_after(took.as_secs_f32());
            update.partial = Some(text);
        }

        update.speaking = detected;
        update
    }

    pub fn finish(mut self) -> Vec<String> {
        // A phrase cut off mid-word is recognized from everything heard of it
        // (what its partials showed); the detector flushes only its last piece.
        if self.speaking && self.live.len() > self.cut {
            let text = self.recognizer.transcribe(&self.live[self.cut..]);

            return if text.is_empty() {
                Vec::new()
            } else {
                vec![text]
            };
        }

        self.detector.flush();
        let mut finals = self.finished_phrases();

        if finals.is_empty() && !self.live.is_empty() {
            let text = self.recognizer.transcribe(&self.live);

            if !text.is_empty() {
                finals.push(text);
            }
        }

        finals
    }

    fn finished_phrases(&mut self) -> Vec<String> {
        let mut phrases = Vec::new();

        while let Some(segment) = self.detector.front() {
            phrases.push(segment.samples().to_vec());
            self.detector.pop();
        }

        // The detector cuts a phrase at the moment it noticed speech, a
        // syllable late. One phrase that has ended in silence was followed
        // here from before its first sound: that is what is recognized.
        let live = self.live.len();

        if let [phrase] = phrases.as_mut_slice() {
            if whole_phrase(&self.live, phrase.len(), self.speaking) {
                *phrase = std::mem::take(&mut self.live);
            }
        }

        // A phrase a cut already handed over in part: only what came after the cut is recognized (the detector's
        // piece ends where what was heard ends, so the cut counts back from there).
        if self.cut > 0 {
            if let Some(first) = phrases.first_mut() {
                let done = self.cut.saturating_sub(live.saturating_sub(first.len()));
                first.drain(..done.min(first.len()));
            }
        }

        phrases
            .iter()
            .filter(|phrase| !phrase.is_empty())
            .map(|phrase| self.recognizer.transcribe(phrase))
            .filter(|text| !text.is_empty())
            .collect()
    }

    fn remember_pre_roll(&mut self, samples: &[f32]) {
        for &sample in samples {
            if self.pre_roll.len() == PRE_ROLL_SAMPLES {
                self.pre_roll.pop_front();
            }

            self.pre_roll.push_back(sample);
        }
    }
}

/// `live` is what was heard since just before the phrase began.
fn whole_phrase(live: &[f32], detected_len: usize, speaking: bool) -> bool {
    !speaking && live.len() >= detected_len
}

fn partial_step_after(decode_seconds: f32) -> usize {
    let paced = (decode_seconds * PARTIAL_STEP_PER_DECODE_SECOND) as usize;

    paced.max(PARTIAL_STEP_SAMPLES)
}

/// Scaled so normal speech reaches about 0.5–1.
fn loudness(samples: &[f32]) -> f32 {
    if samples.is_empty() {
        return 0.0;
    }

    let mean = samples.iter().map(|sample| sample * sample).sum::<f32>() / samples.len() as f32;

    (mean.sqrt() * 6.0).min(1.0)
}

#[cfg(test)]
mod tests {
    use super::{loudness, partial_step_after, whole_phrase, PARTIAL_STEP_SAMPLES};

    #[test]
    fn a_phrase_that_ended_in_silence_is_recognized_from_before_its_first_sound() {
        // Followed from the pre-roll on: longer than the detector's cut.
        assert!(whole_phrase(&[0.0; 2_000], 1_600, false));
        // The next phrase has begun, or the phrase was not followed from its start: the detector's cut stands.
        assert!(!whole_phrase(&[0.0; 2_000], 1_600, true));
        assert!(!whole_phrase(&[0.0; 400], 1_600, false));
        assert!(!whole_phrase(&[], 1_600, false));
    }

    #[test]
    fn a_slow_recognizer_waits_for_more_speech_between_partials() {
        assert_eq!(partial_step_after(0.05), PARTIAL_STEP_SAMPLES);
        assert_eq!(partial_step_after(1.5), 24_000);
    }

    #[test]
    fn loudness_is_zero_for_silence_and_capped_for_shouting() {
        assert_eq!(loudness(&[]), 0.0);
        assert_eq!(loudness(&[0.0; 160]), 0.0);
        assert_eq!(loudness(&[1.0; 160]), 1.0);
    }
}
