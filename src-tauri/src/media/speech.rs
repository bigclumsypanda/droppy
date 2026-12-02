//! The voice activity detector finds the phrases; one longer than `LONGEST` is cut at its quietest moment (speech
//! without pauses comes out of the detector minutes long, and a recognizer hears a long piece much slower). Phrases
//! are heard one by one: a batch of unequal lengths is heard slower than each alone.

use serde::Serialize;
use sherpa_onnx::VoiceActivityDetector;

use crate::sound::SAMPLE_RATE;
use crate::speech::recognizers::Recognizer;

const FEED: usize = SAMPLE_RATE as usize / 2;
/// The detector notices a phrase a syllable late.
const LEAD: usize = SAMPLE_RATE as usize / 5;
const TAIL: usize = SAMPLE_RATE as usize * 3 / 10;
/// A longer one is cut at its quietest moment after `SHORTEST`.
pub const LONGEST: usize = SAMPLE_RATE as usize * 15;
const SHORTEST: usize = SAMPLE_RATE as usize * 6;
const WINDOW: usize = SAMPLE_RATE as usize / 20;

/// Seconds of the file.
#[derive(Debug, Clone, Serialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct Line {
    pub start: f64,
    pub end: f64,
    pub text: String,
}

/// As sample ranges.
pub fn phrases(detector: &VoiceActivityDetector, samples: &[f32]) -> Vec<(usize, usize)> {
    let mut found = Vec::new();
    let mut take = |detector: &VoiceActivityDetector| {
        while let Some(segment) = detector.front() {
            let start = segment.start().max(0) as usize;
            found.push((start, start + segment.samples().len()));
            detector.pop();
        }
    };

    for chunk in samples.chunks(FEED) {
        detector.accept_waveform(chunk);
        take(detector);
    }

    detector.flush();
    take(detector);

    found
}

/// Pieces of at most `LONGEST`, each cut where the sound is quietest.
fn cut(samples: &[f32], mut start: usize, end: usize) -> Vec<(usize, usize)> {
    let mut pieces = Vec::new();

    while end - start > LONGEST {
        let quietest = (start + SHORTEST..start + LONGEST - WINDOW)
            .step_by(WINDOW)
            .min_by(|&one, &other| {
                loudness(&samples[one..one + WINDOW])
                    .total_cmp(&loudness(&samples[other..other + WINDOW]))
            })
            .map_or(start + LONGEST, |window| window + WINDOW / 2);

        pieces.push((start, quietest));
        start = quietest;
    }

    pieces.push((start, end));

    pieces
}

fn loudness(window: &[f32]) -> f32 {
    window.iter().map(|sample| sample * sample).sum::<f32>()
}

/// `samples` begin `offset` seconds into the file; a phrase going on at `until` (a sample index) is heard to its end,
/// so the next part begins after it, not in the middle of a word.
pub fn hear(
    recognizer: &Recognizer,
    detector: &VoiceActivityDetector,
    samples: &[f32],
    offset: f64,
    until: usize,
) -> (Vec<Line>, usize) {
    let ranges: Vec<(usize, usize)> = phrases(detector, samples)
        .into_iter()
        .map(|(start, end)| (start.saturating_sub(LEAD), (end + TAIL).min(samples.len())))
        .filter(|(start, end)| end > start)
        .flat_map(|(start, end)| cut(samples, start, end))
        .take_while(|(start, _)| *start < until)
        .collect();
    let ended = ranges
        .last()
        .map_or(until, |(_, end)| (*end).max(until))
        .min(samples.len());
    let lines = ranges
        .into_iter()
        .filter_map(|(start, end)| {
            let text = recognizer.transcribe(&samples[start..end]);

            (!text.is_empty()).then(|| Line {
                start: offset + start as f64 / f64::from(SAMPLE_RATE),
                end: offset + end as f64 / f64::from(SAMPLE_RATE),
                text,
            })
        })
        .collect();

    (lines, ended)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_long_phrase_is_cut_where_it_is_quietest() {
        let second = SAMPLE_RATE as usize;
        // 38 s of sound, quiet only around 12 s and 25 s.
        let samples: Vec<f32> = (0..38 * second)
            .map(|index| {
                let at = index as f64 / second as f64;
                let quiet = (at - 12.0).abs() < 0.1 || (at - 25.0).abs() < 0.1;

                if quiet {
                    0.0
                } else {
                    0.5
                }
            })
            .collect();
        let pieces = cut(&samples, 0, samples.len());

        assert_eq!(pieces.len(), 3);
        assert!(pieces.iter().all(|(start, end)| end - start <= LONGEST));
        assert!(
            (pieces[0].1 as f64 / second as f64 - 12.0).abs() < 0.1,
            "{pieces:?}"
        );
        assert!(
            (pieces[1].1 as f64 / second as f64 - 25.0).abs() < 0.1,
            "{pieces:?}"
        );
        assert_eq!(pieces[2].1, samples.len());
        assert_eq!(cut(&samples, 0, 5 * second), vec![(0, 5 * second)]);
    }
}
