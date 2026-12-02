//! `cargo test --lib media::bench -- --ignored --nocapture`, with `DROPPY_MEDIA_BENCH` naming a folder of test files.

use std::path::{Path, PathBuf};
use std::time::Instant;

use crate::speech::catalog::SpeechModelFamily;
use crate::speech::engines::{voice_activity_detector, SherpaRecognizer};
use crate::speech::recognizers::Recognizer;

fn models() -> PathBuf {
    let home = std::env::var("HOME").expect("a home");

    Path::new(&home).join("Library/Application Support/app.droppy.desktop/speech-models")
}

#[test]
#[ignore = "needs installed speech models and DROPPY_MEDIA_BENCH"]
fn reading_files_takes() {
    let folder = PathBuf::from(std::env::var("DROPPY_MEDIA_BENCH").expect("DROPPY_MEDIA_BENCH"));
    let vad = models().join("silero-vad");

    for (id, family) in [
        ("parakeet-v3", SpeechModelFamily::NemoTransducer),
        ("whisper-turbo", SpeechModelFamily::Whisper),
    ] {
        let started = Instant::now();
        let recognizer = Recognizer::of(Box::new(
            SherpaRecognizer::load(&models().join(id), family, None).expect("a recognizer"),
        ));
        println!("{id}: loaded in {} ms", started.elapsed().as_millis());

        for name in ["en.m4a", "long.wav", "ru.flac", "slides.mp4"] {
            let path = folder.join(name);
            let started = Instant::now();
            let probed = super::probe(&path).expect("probed");
            let probe_ms = started.elapsed().as_millis();
            let to = probed
                .duration
                .unwrap_or(0.0)
                .min(if id == "whisper-turbo" { 60.0 } else { 400.0 });
            let detector = voice_activity_detector(&vad).expect("a detector");
            let heard = super::hear(&path, 0.0, to, id, &recognizer, &detector).expect("heard");
            println!(
                "  {name}: {to:.0} s of sound, probe {probe_ms} ms, decode {} ms, hear {} ms ({:.1}x), {} phrases; first: {:?}",
                heard.decode_ms,
                heard.hear_ms,
                to / (heard.hear_ms.max(1) as f64 / 1000.0),
                heard.lines.len(),
                heard.lines.first().map(|line| (line.start, line.text.clone())),
            );
        }
    }

    for name in ["slides.mp4", "slides-hevc.mp4"] {
        let path = folder.join(name);
        let probed = super::probe(&path).expect("probed");
        let duration = probed.duration.unwrap_or(0.0);

        for (count, side) in [(9, 533), (16, 400), (9, 1600)] {
            let started = Instant::now();
            let taken =
                super::video::frames(&path, &super::frame_times(0.0, duration, count), side)
                    .expect("frames");
            println!(
                "{name}: {count} pictures at {side}px in {} ms ({:?})",
                started.elapsed().as_millis(),
                taken.first().map(|(_, picture)| picture.dimensions()),
            );
        }
    }
}
