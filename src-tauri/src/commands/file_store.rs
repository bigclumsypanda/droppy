//! Bytes never travel as JSON: staging takes a path or a raw request body, and reads answer with a raw response.

use std::collections::HashSet;
use std::path::{Path, PathBuf};
use std::sync::Mutex;

use base64::{engine::general_purpose::STANDARD as BASE64_STANDARD, Engine as _};
use serde::{Deserialize, Serialize};
use tauri::ipc::{InvokeBody, Request, Response};
use tauri::State;

use crate::commands::picking::{lock_error, PickedPath};
use crate::filesystem::{atomic_write, read_binary_file};
use crate::persistence::file_store::{display_name, path_display_name, FileStore, StagedFile};
use crate::persistence::file_types::{picker_extensions, MAX_WORKSPACE_FILE_BYTES};
use crate::security::error::CommandError;
use crate::security::path_guard::PathGuard;

/// Base64 of the UTF-8 file name.
const NAME_HEADER: &str = "x-file-name";

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct DroppedFilesRequest {
    paths: Vec<String>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct StoredFileRequest {
    sha256: String,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct ExportFileRequest {
    sha256: String,
    name: String,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct SweepRequest {
    keep: Vec<String>,
}

#[derive(Debug, Default, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct StagedFiles {
    files: Vec<StagedFile>,
    rejected: Vec<String>,
}

/// Only these can be imported as dropped, so the webview never names a path of its own choosing.
#[derive(Debug, Default)]
pub struct DroppedPaths(Mutex<Vec<PathBuf>>);

impl DroppedPaths {
    pub fn remember(&self, paths: &[PathBuf]) {
        if let Ok(mut held) = self.0.lock() {
            *held = paths.to_vec();
        }
    }

    pub(crate) fn held(&self, requested: &[String]) -> Vec<PathBuf> {
        let Ok(held) = self.0.lock() else {
            return Vec::new();
        };

        held.iter()
            .filter(|path| {
                requested
                    .iter()
                    .any(|wanted| Path::new(wanted) == path.as_path())
            })
            .cloned()
            .collect()
    }
}

#[tauri::command(rename = "file_store.stage_pick")]
pub async fn file_store_stage_pick(
    guard: State<'_, Mutex<PathGuard>>,
    store: State<'_, FileStore>,
) -> Result<Option<StagedFiles>, CommandError> {
    let picked = rfd::AsyncFileDialog::new()
        .add_filter("Pictures and documents", &picker_extensions())
        .pick_files()
        .await;

    let Some(files) = picked else {
        return Ok(None);
    };

    let paths: Vec<PathBuf> = files
        .into_iter()
        .map(|file| file.path().to_path_buf())
        .collect();

    Ok(Some(stage_paths(&guard, &store, paths)?))
}

#[tauri::command(rename = "file_store.stage_dropped")]
pub async fn file_store_stage_dropped(
    guard: State<'_, Mutex<PathGuard>>,
    dropped: State<'_, DroppedPaths>,
    store: State<'_, FileStore>,
    request: DroppedFilesRequest,
) -> Result<StagedFiles, CommandError> {
    let held = dropped.held(&request.paths);
    let mut result = stage_paths(&guard, &store, held.clone())?;

    // A path the window's drop did not bring is never read; say so instead of nothing happening.
    for path in request
        .paths
        .iter()
        .map(PathBuf::from)
        .filter(|path| !held.contains(path))
    {
        result.rejected.push(format!(
            "{}: drop it on the window again",
            path_display_name(&path)
        ));
    }

    Ok(result)
}

#[tauri::command(rename = "file_store.stage_bytes")]
pub async fn file_store_stage_bytes(
    store: State<'_, FileStore>,
    request: Request<'_>,
) -> Result<StagedFile, CommandError> {
    let name = request
        .headers()
        .get(NAME_HEADER)
        .and_then(|value| value.to_str().ok())
        .and_then(|value| BASE64_STANDARD.decode(value).ok())
        .and_then(|bytes| String::from_utf8(bytes).ok())
        .ok_or_else(|| {
            CommandError::service("file_store.stage_bytes needs a base64 UTF-8 x-file-name header")
        })?;
    let InvokeBody::Raw(bytes) = request.body() else {
        return Err(CommandError::service(
            "file_store.stage_bytes takes the bytes as a raw body",
        ));
    };

    store.stage(&name, bytes).map_err(CommandError::service)
}

#[tauri::command(rename = "file_store.read")]
pub async fn file_store_read(
    store: State<'_, FileStore>,
    request: StoredFileRequest,
) -> Result<Response, CommandError> {
    store
        .read(&request.sha256)
        .map(Response::new)
        .map_err(CommandError::service)
}

/// `None` when cancelled.
#[tauri::command(rename = "file_store.export")]
pub async fn file_store_export(
    guard: State<'_, Mutex<PathGuard>>,
    store: State<'_, FileStore>,
    request: ExportFileRequest,
) -> Result<Option<PickedPath>, CommandError> {
    let bytes = store.read(&request.sha256).map_err(CommandError::service)?;
    let picked = rfd::AsyncFileDialog::new()
        .set_file_name(display_name(&request.name))
        .save_file()
        .await;

    let Some(target) = picked else {
        return Ok(None);
    };

    let resolved = guard
        .lock()
        .map_err(lock_error)?
        .admit_user_selected_file(target.path().to_path_buf())?;

    atomic_write(&resolved, &bytes)?;

    Ok(Some(PickedPath {
        path: resolved.to_string_lossy().into_owned(),
    }))
}

#[tauri::command(rename = "file_store.sweep")]
pub async fn file_store_sweep(
    store: State<'_, FileStore>,
    request: SweepRequest,
) -> Result<usize, CommandError> {
    let keep: HashSet<String> = request.keep.into_iter().collect();

    Ok(store.sweep(&keep))
}

/// A folder or unreadable path is refused alone.
fn stage_paths(
    guard: &Mutex<PathGuard>,
    store: &FileStore,
    paths: Vec<PathBuf>,
) -> Result<StagedFiles, CommandError> {
    let mut result = StagedFiles::default();
    let mut allowed = Vec::new();

    {
        let guard = guard.lock().map_err(lock_error)?;

        for path in paths {
            match guard.admit_user_selected_file(path.clone()) {
                Ok(resolved) if resolved.is_file() => allowed.push(resolved),
                _ => result.rejected.push(format!(
                    "{}: not a file that can be added",
                    path_display_name(&path)
                )),
            }
        }
    }

    for path in allowed {
        let name = path_display_name(&path);
        let staged = match read_binary_file(&path, Some(MAX_WORKSPACE_FILE_BYTES)) {
            Ok((bytes, _)) => store.stage(&name, &bytes),
            Err(_) => Err(format!(
                "{name}: files up to {} MB can be added",
                MAX_WORKSPACE_FILE_BYTES / (1024 * 1024)
            )),
        };

        match staged {
            Ok(file) => result.files.push(file),
            Err(reason) => result.rejected.push(reason),
        }
    }

    Ok(result)
}
