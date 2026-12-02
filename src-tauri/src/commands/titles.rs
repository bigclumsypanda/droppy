use serde::Deserialize;
use tauri::{AppHandle, Manager};

use crate::security::error::CommandError;
use crate::speech::catalog::TITLES_MODEL_ID;
use crate::speech::state::SpeechState;

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct TitleRequest {
    pub message: String,
}

/// `None` when the model is not installed or wrote nothing usable.
#[tauri::command(rename = "titles.write")]
pub async fn titles_write(
    app: AppHandle,
    request: TitleRequest,
) -> Result<Option<String>, CommandError> {
    tauri::async_runtime::spawn_blocking(move || {
        let state = app.state::<SpeechState>();

        if !state.folders.is_installed(TITLES_MODEL_ID) {
            return Ok(None);
        }

        crate::titles::write(&state.folders.model_dir(TITLES_MODEL_ID), &request.message)
    })
    .await
    .map_err(|error| CommandError::service(format!("the title was not written: {error}")))?
    .map_err(CommandError::service)
}
