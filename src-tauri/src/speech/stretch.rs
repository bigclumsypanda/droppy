//! WSOLA (waveform-similarity overlap-add): each next frame is taken where the waveform best continues the one
//! before, so the periods line up and nothing clicks. Supertonic asked to speak fast itself swallows words (at ×1.5
//! a short question came out silent in two runs of five), so it speaks at its pace and is made faster here.

/// A few periods of the lowest voice.
const FRAME_SECONDS: f32 = 0.025;
/// As a share of the frame.
const TOLERANCE: f32 = 0.25;
const UNCHANGED: f32 = 0.01;
/// Samples between the places a frame is first tried at.
const COARSE_STEP: usize = 4;
/// Samples between the points compared there: every eighth still samples a voice's lower formants (5.5 kHz at
/// 44.1 kHz), which is where frames line up.
const COARSE_POINTS: usize = 8;

/// 2: half as long.
pub fn faster(samples: &[f32], sample_rate: u32, factor: f32) -> Vec<f32> {
    let frame = ((FRAME_SECONDS * sample_rate as f32) as usize).max(16) & !1;

    if !factor.is_finite() || (factor - 1.0).abs() < UNCHANGED || samples.len() < frame * 2 {
        return samples.to_vec();
    }

    let hop = frame / 2;
    let tolerance = (TOLERANCE * frame as f32) as usize;
    let length = (samples.len() as f32 / factor).round() as usize;
    let window: Vec<f32> = (0..frame)
        .map(|index| 0.5 - 0.5 * (std::f32::consts::TAU * index as f32 / frame as f32).cos())
        .collect();
    let mut output = vec![0.0f32; length + frame];
    let mut weight = vec![0.0f32; length + frame];
    let last_start = samples.len() - frame;
    let mut taken = 0usize;
    let mut placed = 0usize;

    while placed < length {
        let nominal = ((placed as f32 * factor).round() as usize).min(last_start);
        let start = if placed == 0 {
            0
        } else {
            best_continuation(
                samples,
                (taken + hop).min(last_start),
                nominal,
                tolerance,
                frame,
                last_start,
            )
        };

        for (offset, gain) in window.iter().enumerate() {
            output[placed + offset] += samples[start + offset] * gain;
            weight[placed + offset] += gain;
        }

        taken = start;
        placed += hop;
    }

    output.truncate(length);

    for (sample, weight) in output.iter_mut().zip(&weight) {
        if *weight > 1e-3 {
            *sample /= weight;
        }
    }

    output
}

/// Stretched `ratio` times longer, then played `ratio` times faster: the formants rise with the pitch.
pub fn raised(samples: &[f32], sample_rate: u32, ratio: f32) -> Vec<f32> {
    if !ratio.is_finite() || ratio <= 0.0 || (ratio - 1.0).abs() < UNCHANGED {
        return samples.to_vec();
    }

    let longer = faster(samples, sample_rate, 1.0 / ratio);
    let length = (longer.len() as f32 / ratio).floor() as usize;

    (0..length)
        .map(|index| {
            let at = index as f32 * ratio;
            let left = at.floor() as usize;
            let share = at - left as f32;
            let first = longer.get(left).copied().unwrap_or(0.0);
            let second = longer.get(left + 1).copied().unwrap_or(first);

            first + (second - first) * share
        })
        .collect()
}

/// Searched on every fourth place at an eighth of the frame's points, then refined around the best at every point: a
/// tenth of the work of the fine search it replaced (raising a short sentence an octave cost a third of a second before
/// its first sound in a debug build), with the same pick within a sample or two.
fn best_continuation(
    samples: &[f32],
    natural: usize,
    nominal: usize,
    tolerance: usize,
    frame: usize,
    last_start: usize,
) -> usize {
    let target = &samples[natural..natural + frame];
    let similarity = |start: usize, stride: usize| -> f32 {
        let candidate = &samples[start..start + frame];
        let (mut product, mut energy) = (0.0f32, 1e-9f32);

        for index in (0..frame).step_by(stride) {
            product += target[index] * candidate[index];
            energy += candidate[index] * candidate[index];
        }

        product / energy.sqrt()
    };
    // Each place is scored once (`max_by` on the score itself would score both sides of every comparison).
    let best = |places: &mut dyn Iterator<Item = usize>, stride: usize| -> Option<usize> {
        places
            .map(|start| (start, similarity(start, stride)))
            .max_by(|a, b| a.1.total_cmp(&b.1))
            .map(|(start, _)| start)
    };
    let low = nominal.saturating_sub(tolerance);
    let high = (nominal + tolerance).min(last_start);
    let coarse = best(&mut (low..=high).step_by(COARSE_STEP), COARSE_POINTS).unwrap_or(nominal);
    let near =
        coarse.saturating_sub(COARSE_STEP - 1).max(low)..=(coarse + COARSE_STEP - 1).min(high);

    best(&mut near.into_iter(), 1).unwrap_or(coarse)
}

#[cfg(test)]
mod tests {
    use super::*;

    const RATE: u32 = 24_000;

    fn tone(frequency: f32, seconds: f32) -> Vec<f32> {
        (0..(seconds * RATE as f32) as usize)
            .map(|index| {
                (std::f32::consts::TAU * frequency * index as f32 / RATE as f32).sin() * 0.5
            })
            .collect()
    }

    /// The pitch of a pure tone, twice over.
    fn crossings_per_second(samples: &[f32]) -> f32 {
        let crossings = samples
            .windows(2)
            .filter(|pair| (pair[0] < 0.0) != (pair[1] < 0.0))
            .count();

        crossings as f32 / (samples.len() as f32 / RATE as f32)
    }

    #[test]
    fn shortens_by_the_factor_and_keeps_the_pitch() {
        let voice = tone(180.0, 2.0);
        let fast = faster(&voice, RATE, 1.5);

        assert_eq!(fast.len(), (voice.len() as f32 / 1.5).round() as usize);
        assert!(fast
            .iter()
            .all(|sample| sample.is_finite() && sample.abs() <= 0.51));

        // The middle, away from the edges a single frame covers.
        let middle = &fast[fast.len() / 4..fast.len() * 3 / 4];
        let pitch = crossings_per_second(middle) / 2.0;

        assert!((pitch - 180.0).abs() < 3.0, "pitch {pitch}");
    }

    #[test]
    fn raises_the_pitch_and_keeps_the_length() {
        let voice = tone(200.0, 1.0);
        let raised = raised(&voice, RATE, 1.5);
        let ratio = raised.len() as f32 / voice.len() as f32;

        assert!((ratio - 1.0).abs() < 0.03, "length ratio {ratio}");
        assert!(
            (crossings_per_second(&raised) / crossings_per_second(&voice) - 1.5).abs() < 0.1,
            "pitch ratio {}",
            crossings_per_second(&raised) / crossings_per_second(&voice)
        );
    }

    #[test]
    fn leaves_audio_alone_at_its_own_pace_and_when_too_short() {
        let voice = tone(200.0, 0.5);

        assert_eq!(faster(&voice, RATE, 1.0), voice);
        assert_eq!(faster(&voice[..100], RATE, 1.5), voice[..100].to_vec());
    }
}
