//! A file is read a part at a time: a part is as long as the recognizer hears in about `BUDGET_SECONDS`, so every call
//! answers soon. Windows and macOS only: a video's pictures are the system's to decode.

pub mod audio;
mod awake;
#[cfg(test)]
mod bench;
mod speech;
pub mod video;

use std::collections::HashMap;
use std::path::Path;
use std::sync::Mutex;
use std::time::Instant;

use serde::Serialize;

pub use self::audio::Sound;
pub use self::awake::Awake;
pub use self::speech::Line;
use crate::speech::recognizers::Recognizer;

/// Seconds of the recognizer's work; the part is cut to fit it.
const BUDGET_SECONDS: f64 = 12.0;
const MIN_PART_SECONDS: f64 = 30.0;
const MAX_PART_SECONDS: f64 = 900.0;
/// Before a recognizer has been timed: on the low side (Parakeet hears about 9× faster than speech on four cores,
/// Whisper on the CPU about 2×), so a first part answers soon.
const FIRST_SPEED: f64 = 5.0;
/// A part this long or longer teaches how fast a recognizer hears.
const TIMED_SECONDS: f64 = 20.0;
pub const MAX_FRAMES: u32 = 16;

/// Seconds of sound per second, for the next part's length.
static SPEEDS: Mutex<Option<HashMap<String, f64>>> = Mutex::new(None);

fn speed(recognizer: &str) -> f64 {
    SPEEDS
        .lock()
        .ok()
        .and_then(|speeds| speeds.as_ref()?.get(recognizer).copied())
        .unwrap_or(FIRST_SPEED)
}

/// A short part says little of the speed (start-up weighs on it), so only parts of `TIMED_SECONDS` or more count,
/// each half of the estimate.
fn timed(recognizer: &str, sound: f64, took: f64) {
    if sound < TIMED_SECONDS || took <= 0.0 {
        return;
    }

    if let Ok(mut speeds) = SPEEDS.lock() {
        let speeds = speeds.get_or_insert_with(HashMap::new);
        let measured = sound / took;
        let speed = speeds
            .get(recognizer)
            .map_or(measured, |known| (known + measured) / 2.0);
        speeds.insert(recognizer.to_owned(), speed);
    }
}

pub fn part_seconds(recognizer: &str) -> f64 {
    (speed(recognizer) * BUDGET_SECONDS).clamp(MIN_PART_SECONDS, MAX_PART_SECONDS)
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Probed {
    pub duration: Option<f64>,
    pub sound: Option<Sound>,
    pub pictures: Option<video::Pictures>,
}

pub fn probe(path: &Path) -> Result<Probed, String> {
    let sound = audio::probe(path)?;
    let pictures = video::probe(path).unwrap_or(None);
    let picture_duration = pictures.as_ref().and_then(|pictures| pictures.duration);

    let duration = match (
        sound.as_ref().and_then(|sound| sound.duration),
        picture_duration,
    ) {
        (Some(sound), Some(pictures)) => Some(sound.max(pictures)),
        (sound, pictures) => sound.or(pictures),
    };

    if sound.is_none() && pictures.is_none() {
        return Err("this file is not audio or video Droppy can read".into());
    }

    Ok(Probed {
        duration,
        sound,
        pictures,
    })
}

/// The phrase going on at the part's end is heard to its end.
pub struct Heard {
    pub lines: Vec<Line>,
    pub to: f64,
    pub decode_ms: u64,
    pub hear_ms: u64,
}

/// `id` names the recognizer, for timing its speed.
pub fn hear(
    path: &Path,
    from: f64,
    to: f64,
    id: &str,
    recognizer: &Recognizer,
    detector: &sherpa_onnx::VoiceActivityDetector,
) -> Result<Heard, String> {
    let rate = f64::from(crate::sound::SAMPLE_RATE);
    let started = Instant::now();
    // A little past the end, for the phrase going on there.
    let past = (speech::LONGEST as f64 / rate) + 1.0;
    let samples = audio::decode(path, from, to + past)?;
    let decoded = started.elapsed();
    let until = (((to - from) * rate) as usize).min(samples.len());
    let (lines, ended) = speech::hear(recognizer, detector, &samples, from, until);
    let heard = started.elapsed() - decoded;

    timed(id, ended as f64 / rate, heard.as_secs_f64());

    Ok(Heard {
        lines,
        to: from + ended as f64 / rate,
        decode_ms: decoded.as_millis() as u64,
        hear_ms: heard.as_millis() as u64,
    })
}

/// The middle of each of `count` equal stretches.
pub fn frame_times(from: f64, to: f64, count: u32) -> Vec<f64> {
    let span = (to - from).max(0.0);

    (0..count)
        .map(|index| from + span * (f64::from(index) + 0.5) / f64::from(count.max(1)))
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn pictures_are_taken_in_the_middle_of_equal_stretches() {
        assert_eq!(
            frame_times(10.0, 20.0, 5),
            vec![11.0, 13.0, 15.0, 17.0, 19.0]
        );
        assert_eq!(frame_times(0.0, 0.0, 2), vec![0.0, 0.0]);
    }

    #[test]
    fn a_part_is_as_long_as_the_recognizer_hears_in_its_budget() {
        assert_eq!(
            part_seconds("never-timed-recognizer"),
            FIRST_SPEED * BUDGET_SECONDS
        );

        timed("slow-test-recognizer", 60.0, 60.0);
        assert_eq!(part_seconds("slow-test-recognizer"), MIN_PART_SECONDS);

        timed("fast-test-recognizer", 600.0, 1.0);
        assert_eq!(part_seconds("fast-test-recognizer"), MAX_PART_SECONDS);

        timed("halved-test-recognizer", 8.0, 0.1);
        assert_eq!(
            part_seconds("halved-test-recognizer"),
            FIRST_SPEED * BUDGET_SECONDS
        );
        timed("halved-test-recognizer", 60.0, 10.0);
        timed("halved-test-recognizer", 100.0, 10.0);
        assert_eq!(part_seconds("halved-test-recognizer"), 8.0 * BUDGET_SECONDS);
    }
}
