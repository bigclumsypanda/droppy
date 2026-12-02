//! Every answer says how long each step took, so the agent sees what reading costs.

use std::path::PathBuf;
use std::time::Instant;

use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Manager};

use crate::media::{self, Line, Probed};
use crate::security::error::CommandError;
use crate::speech::state::SpeechState;

const SHEET_SIDE: u32 = 1600;
/// A file that does not tell its length has its pictures taken over this much of it at a time.
const UNKNOWN_LENGTH_SECONDS: f64 = 600.0;
/// Small text is lost at the sheet's size.
const READ_SIDE: u32 = 1600;

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct MediaRequest {
    path: String,
    /// Seconds into the file.
    #[serde(default)]
    from: Option<f64>,
    /// Else as long as the recognizer hears in a call's budget (the whole file when nothing is heard).
    #[serde(default)]
    to: Option<f64>,
    #[serde(default)]
    frames: Option<u32>,
    /// None: nothing is heard.
    #[serde(default)]
    recognizer: Option<String>,
    #[serde(default)]
    language: Option<String>,
    #[serde(default)]
    read_text: bool,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct MediaSheet {
    data: String,
    width: u32,
    height: u32,
    columns: u32,
    rows: u32,
    /// Seconds of the file.
    times: Vec<f64>,
    /// Left out as the same as the one before.
    skipped: u32,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct FrameText {
    frame: usize,
    lines: Vec<String>,
}

#[derive(Debug, Default, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Timings {
    probe_ms: u64,
    /// Includes loading the recognizer when the microphone has not.
    load_ms: u64,
    decode_ms: u64,
    hear_ms: u64,
    pictures_ms: u64,
    text_ms: u64,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct MediaPart {
    file: Probed,
    from: f64,
    to: f64,
    /// None when hearing was not asked or the file has no sound.
    lines: Option<Vec<Line>>,
    sheet: Option<MediaSheet>,
    texts: Vec<FrameText>,
    notes: Vec<String>,
    timings: Timings,
}

fn failed(error: impl ToString) -> CommandError {
    CommandError::service(error.to_string())
}

fn ms(started: Instant) -> u64 {
    started.elapsed().as_millis() as u64
}

#[tauri::command(rename = "media.read")]
pub async fn media_read(app: AppHandle, request: MediaRequest) -> Result<MediaPart, CommandError> {
    let path = PathBuf::from(&request.path);

    if !path.is_absolute() {
        return Err(CommandError::service("the path must be absolute"));
    }

    // At full speed even with Droppy's windows hidden (App Nap would slow hearing many times over).
    let _awake = media::Awake::begin("Reading an audio or video file for Droppy's agent");
    let handle = app.clone();
    let (mut part, pictures) =
        tauri::async_runtime::spawn_blocking(move || read(&handle, &path, &request))
            .await
            .map_err(failed)?
            .map_err(failed)?;

    if let Some((pictures, want_text)) = pictures {
        finish_pictures(&app, &mut part, pictures, want_text).await?;
    }

    Ok(part)
}

type Taken = Vec<(f64, image::RgbaImage)>;

/// The words on the pictures are read afterwards, on the desktop's worker.
#[allow(clippy::type_complexity)]
fn read(
    app: &AppHandle,
    path: &std::path::Path,
    request: &MediaRequest,
) -> Result<(MediaPart, Option<(Taken, bool)>), String> {
    let started = Instant::now();
    let file = media::probe(path)?;
    let mut timings = Timings {
        probe_ms: ms(started),
        ..Timings::default()
    };
    let mut notes = Vec::new();
    let duration = file.duration.unwrap_or(f64::MAX);
    let from = request.from.unwrap_or(0.0).clamp(0.0, duration.max(0.0));
    let hearing = request
        .recognizer
        .as_deref()
        .filter(|_| file.sound.is_some());
    // Pictures alone are quick: the whole file at once; what is said is heard a part at a time.
    let to = request
        .to
        .unwrap_or_else(|| match hearing {
            Some(id) => from + media::part_seconds(id),
            None => file.duration.unwrap_or(from + UNKNOWN_LENGTH_SECONDS),
        })
        .clamp(from, duration);

    let mut to = to;
    let lines = match hearing {
        Some(id) => {
            let state = app.state::<SpeechState>();
            let language = request
                .language
                .as_deref()
                .filter(|language| *language != "auto");

            let loading = Instant::now();
            let ready = state.hearing(id, language);
            timings.load_ms = ms(loading);

            match ready {
                Ok((recognizer, detector)) => {
                    let heard = media::hear(path, from, to, id, &recognizer, &detector)?;
                    // A part asked by its end ends there; one sized by the budget ends after its last phrase.
                    if request.to.is_none() {
                        to = heard.to.min(duration);
                    }
                    timings.decode_ms = heard.decode_ms;
                    timings.hear_ms = heard.hear_ms;

                    Some(heard.lines)
                }
                Err(reason) => {
                    notes.push(format!("what is said was not heard: {reason}"));

                    None
                }
            }
        }
        None => None,
    };

    let count = request.frames.unwrap_or(0).min(media::MAX_FRAMES);
    let mut pictures = None;

    if count > 0 && file.pictures.is_some() {
        let started = Instant::now();
        let side = if request.read_text {
            READ_SIDE
        } else {
            let (columns, rows) = crate::desktop::frames::layout(count);
            (SHEET_SIDE / columns.min(rows).max(1)).max(320)
        };

        match media::video::frames(path, &media::frame_times(from, to, count), side) {
            Ok(taken) => pictures = Some((taken, request.read_text)),
            Err(reason) => notes.push(reason),
        }

        timings.pictures_ms = ms(started);
    }

    Ok((
        MediaPart {
            file,
            from,
            to,
            lines,
            sheet: None,
            texts: Vec::new(),
            notes,
            timings,
        },
        pictures,
    ))
}

async fn finish_pictures(
    app: &AppHandle,
    part: &mut MediaPart,
    pictures: Taken,
    want_text: bool,
) -> Result<(), CommandError> {
    let started = Instant::now();
    let mut tiles = crate::desktop::frames::Tiles::new(pictures.len() as u32, SHEET_SIDE);
    let mut kept = Vec::new();
    let mut times = Vec::new();

    for (at, picture) in pictures {
        if tiles.add(&picture) {
            times.push(at);
            kept.push(picture);
        }
    }

    let skipped = tiles.skipped;
    let laid = tiles.lay_out().map_err(failed)?;
    part.timings.pictures_ms += ms(started);

    if want_text {
        let started = Instant::now();
        let desktop = app.state::<crate::desktop::worker::Desktop>();
        let read = desktop
            .run(move |hands| {
                kept.iter()
                    .map(|picture| hands.read_picture(picture))
                    .collect::<Result<Vec<_>, String>>()
            })
            .await;

        match read {
            Ok(read) => {
                let mut before: Option<Vec<String>> = None;

                for (index, lines) in read.into_iter().enumerate() {
                    if lines.is_empty() || before.as_ref() == Some(&lines) {
                        continue;
                    }

                    before = Some(lines.clone());
                    part.texts.push(FrameText {
                        frame: index + 1,
                        lines,
                    });
                }
            }
            Err(reason) => part
                .notes
                .push(format!("the words on the pictures were not read: {reason}")),
        }

        part.timings.text_ms = ms(started);
    }

    part.sheet = Some(MediaSheet {
        data: laid.data,
        width: laid.width,
        height: laid.height,
        columns: laid.columns,
        rows: laid.rows,
        times,
        skipped,
    });

    Ok(())
}
