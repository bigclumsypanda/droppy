use std::time::Duration;

use serde::Deserialize;
use tauri::{AppHandle, State};

use crate::desktop::recorder::{Recorded, Recorder};
use crate::security::error::CommandError;

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct RecordStartRequest {
    every_ms: u64,
    side: u32,
    frames: usize,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct RecordTakeRequest {
    max_side: u32,
}

#[tauri::command(rename = "desktop.record_start")]
pub fn record_start(app: AppHandle, recorder: State<'_, Recorder>, request: RecordStartRequest) {
    let every = Duration::from_millis(request.every_ms.clamp(100, 10_000));
    let pointer = move || {
        app.cursor_position()
            .ok()
            .map(|at| (at.x.round() as i32, at.y.round() as i32))
    };

    recorder.start(
        every,
        request.side.clamp(320, 2000),
        request.frames.clamp(1, 32),
        pointer,
    );
}

/// None when the screen did not change.
#[tauri::command(rename = "desktop.record_take")]
pub async fn record_take(
    recorder: State<'_, Recorder>,
    request: RecordTakeRequest,
) -> Result<Option<Recorded>, CommandError> {
    recorder
        .take(request.max_side.clamp(320, 2560))
        .map_err(CommandError::service)
}

#[tauri::command(rename = "desktop.record_stop")]
pub fn record_stop(recorder: State<'_, Recorder>) {
    recorder.stop();
}
