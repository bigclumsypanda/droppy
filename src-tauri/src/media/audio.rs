//! Decoded with symphonia (plus its Opus decoder) the same on every system and made 16 kHz mono, the rate the
//! recognizers hear at. The file is sought to the part's start, so a later part costs no more than the first.

use std::fs::File;
use std::path::Path;
use std::sync::OnceLock;

use serde::Serialize;
use symphonia::core::audio::GenericAudioBufferRef;
use symphonia::core::codecs::audio::AudioDecoderOptions;
use symphonia::core::codecs::registry::CodecRegistry;
use symphonia::core::common::Tier;
use symphonia::core::errors::Error;
use symphonia::core::formats::probe::Hint;
use symphonia::core::formats::{FormatOptions, FormatReader, SeekMode, SeekTo, TrackType};
use symphonia::core::io::MediaSourceStream;
use symphonia::core::meta::MetadataOptions;
use symphonia::core::units::{Time, TimeBase};
use symphonia_opus::OpusDecoder;

use crate::sound::{Mono16k, SAMPLE_RATE};

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Sound {
    /// Seconds, when the file tells.
    pub duration: Option<f64>,
    pub rate: u32,
    pub channels: usize,
}

fn codecs() -> &'static CodecRegistry {
    static CODECS: OnceLock<CodecRegistry> = OnceLock::new();

    CODECS.get_or_init(|| {
        let mut codecs = CodecRegistry::new();
        symphonia::default::register_enabled_codecs(&mut codecs);
        codecs.register_audio_decoder_at_tier::<OpusDecoder>(Tier::Fallback);

        codecs
    })
}

fn open(path: &Path) -> Result<Box<dyn FormatReader>, String> {
    let file =
        File::open(path).map_err(|error| format!("the file could not be opened: {error}"))?;
    let stream = MediaSourceStream::new(Box::new(file), Default::default());
    let mut hint = Hint::new();

    if let Some(extension) = path.extension().and_then(|extension| extension.to_str()) {
        hint.with_extension(extension);
    }

    symphonia::default::get_probe()
        .probe(
            &hint,
            stream,
            FormatOptions::default(),
            MetadataOptions::default(),
        )
        .map_err(|error| format!("the sound of this file cannot be read ({error})"))
}

fn seconds(base: Option<TimeBase>, units: u64) -> Option<f64> {
    let base = base?;

    Some(units as f64 * f64::from(base.numer.get()) / f64::from(base.denom.get()))
}

/// `None` when it has no sound symphonia can read.
pub fn probe(path: &Path) -> Result<Option<Sound>, String> {
    let format = match open(path) {
        Ok(format) => format,
        // A container symphonia does not know may still be a video the system reads.
        Err(_) => return Ok(None),
    };
    let Some(track) = format.default_track(TrackType::Audio) else {
        return Ok(None);
    };
    let Some(params) = track
        .codec_params
        .as_ref()
        .and_then(|params| params.audio())
    else {
        return Ok(None);
    };

    if codecs()
        .make_audio_decoder(params, &AudioDecoderOptions::default())
        .is_err()
    {
        return Ok(None);
    }

    let duration = track
        .duration
        .map(|duration| duration.get())
        .or(track.num_frames)
        .and_then(|units| seconds(track.time_base, units));

    Ok(Some(Sound {
        duration,
        rate: params.sample_rate.unwrap_or(0),
        channels: params
            .channels
            .as_ref()
            .map_or(0, |channels| channels.count()),
    }))
}

/// 16 kHz mono.
pub fn decode(path: &Path, from: f64, to: f64) -> Result<Vec<f32>, String> {
    let mut format = open(path)?;
    let track = format
        .default_track(TrackType::Audio)
        .ok_or("this file has no sound")?;
    let track_id = track.id;
    let base = track.time_base;
    let params = track
        .codec_params
        .as_ref()
        .and_then(|params| params.audio())
        .ok_or("this file has no sound")?;
    let mut decoder = codecs()
        .make_audio_decoder(params, &AudioDecoderOptions::default())
        .map_err(|error| format!("the sound of this file cannot be decoded ({error})"))?;

    // The place sought to, else the beginning (a file that cannot be sought is read through).
    let mut at = 0.0;

    if from > 0.0 {
        if let Some(time) = Time::try_from_secs_f64(from) {
            let seeked = format.seek(
                SeekMode::Accurate,
                SeekTo::Time {
                    time,
                    track_id: Some(track_id),
                },
            );

            if let Ok(seeked) = seeked {
                at = seconds(base, seeked.actual_ts.get().max(0) as u64).unwrap_or(0.0);
            }
        }
    }

    let mut converter: Option<(u32, usize, Mono16k)> = None;
    let mut out = Vec::new();
    let mut interleaved = Vec::new();
    let wanted = ((to - from).max(0.0) * f64::from(SAMPLE_RATE)) as usize;
    // A seek lands on a packet's edge, or nowhere.
    let mut drop = ((from - at).max(0.0) * f64::from(SAMPLE_RATE)) as usize;

    while out.len() < wanted {
        let packet = match format.next_packet() {
            Ok(Some(packet)) => packet,
            Ok(None) => break,
            Err(Error::ResetRequired) => break,
            Err(error) => return Err(format!("the sound stopped decoding ({error})")),
        };

        if packet.track_id != track_id {
            continue;
        }

        let buffer = match decoder.decode(&packet) {
            Ok(buffer) => buffer,
            // A damaged packet is skipped, as a player would.
            Err(Error::DecodeError(_)) | Err(Error::IoError(_)) => continue,
            Err(error) => return Err(format!("the sound stopped decoding ({error})")),
        };

        let mono = mono(&buffer, &mut converter, &mut interleaved);
        let skip = drop.min(mono.len());
        drop -= skip;
        out.extend_from_slice(&mono[skip..]);
    }

    out.truncate(wanted);

    Ok(out)
}

/// The converter is kept while rate and channels do not change.
fn mono(
    buffer: &GenericAudioBufferRef<'_>,
    converter: &mut Option<(u32, usize, Mono16k)>,
    interleaved: &mut Vec<f32>,
) -> Vec<f32> {
    let rate = buffer.spec().rate();
    let channels = buffer.spec().channels().count().max(1);

    if !matches!(converter, Some((r, c, _)) if *r == rate && *c == channels) {
        *converter = Some((rate, channels, Mono16k::new(rate, channels as u16)));
    }

    interleaved.resize(buffer.samples_interleaved(), 0.0);
    buffer.copy_to_slice_interleaved(interleaved.as_mut_slice());

    converter
        .as_mut()
        .map(|(_, _, converter)| converter.convert(interleaved))
        .unwrap_or_default()
}

#[cfg(test)]
mod tests {
    use super::*;

    /// 440 Hz, `seconds` long, 44.1 kHz stereo.
    fn tone(seconds: f64) -> std::path::PathBuf {
        let rate = 44_100u32;
        let frames = (seconds * f64::from(rate)) as u32;
        let mut wav = Vec::new();
        let data = frames * 4;
        wav.extend_from_slice(b"RIFF");
        wav.extend_from_slice(&(36 + data).to_le_bytes());
        wav.extend_from_slice(b"WAVEfmt ");
        wav.extend_from_slice(&16u32.to_le_bytes());
        wav.extend_from_slice(&1u16.to_le_bytes());
        wav.extend_from_slice(&2u16.to_le_bytes());
        wav.extend_from_slice(&rate.to_le_bytes());
        wav.extend_from_slice(&(rate * 4).to_le_bytes());
        wav.extend_from_slice(&4u16.to_le_bytes());
        wav.extend_from_slice(&16u16.to_le_bytes());
        wav.extend_from_slice(b"data");
        wav.extend_from_slice(&data.to_le_bytes());

        for frame in 0..frames {
            let value = ((f64::from(frame) / f64::from(rate) * 440.0 * std::f64::consts::TAU).sin()
                * 12_000.0) as i16;
            wav.extend_from_slice(&value.to_le_bytes());
            wav.extend_from_slice(&value.to_le_bytes());
        }

        let path = std::env::temp_dir().join(format!("droppy-media-tone-{seconds}.wav"));
        std::fs::write(&path, wav).expect("a test file");

        path
    }

    #[test]
    fn a_file_says_how_long_its_sound_is() {
        let sound = probe(&tone(3.0)).expect("probed").expect("a sound");

        assert_eq!((sound.rate, sound.channels), (44_100, 2));
        assert!((sound.duration.expect("a duration") - 3.0).abs() < 0.01);
    }

    #[test]
    fn only_the_part_asked_for_is_decoded() {
        let path = tone(4.0);
        let part = decode(&path, 1.5, 3.0).expect("decoded");
        let rest = decode(&path, 3.0, 10.0).expect("decoded");

        assert_eq!(part.len(), 24_000);
        assert!((rest.len() as i64 - 16_000).abs() < 400, "{}", rest.len());
        assert!(part.iter().any(|sample| sample.abs() > 0.2));
    }

    #[test]
    fn a_file_without_sound_has_none() {
        let path = std::env::temp_dir().join("droppy-media-not-sound.txt");
        std::fs::write(&path, "plain words").expect("a test file");

        assert!(probe(&path).expect("probed").is_none());
    }
}
