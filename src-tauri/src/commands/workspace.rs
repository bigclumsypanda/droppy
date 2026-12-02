use std::collections::HashMap;
use std::path::PathBuf;
use std::time::Duration;

use base64::prelude::{Engine as _, BASE64_STANDARD};
use serde::Deserialize;
use tauri::ipc::{Channel, InvokeBody, InvokeResponseBody, Request, Response};
use tauri::{AppHandle, Manager, State};

use crate::security::error::CommandError;
use crate::workspace::files::{self, Listing, Matches, PathInfo, TextFile};
use crate::workspace::jobs::{JobEnded, JobOutput, Jobs};
use crate::workspace::run::{self, RunResult, Runs};
use crate::workspace::stdio::{ServerEvent, Servers, Spawn};

/// Base64 of the UTF-8 path.
const PATH_HEADER: &str = "x-path";

/// Read whole up to this size.
const MAX_READ_BYTES: u64 = 512 * 1024 * 1024;

/// Whatever the agent asks.
const MAX_RUN_SECONDS: u64 = 30 * 60;

fn service(message: String) -> CommandError {
    CommandError::service(message)
}

fn absolute(path: &str) -> Result<PathBuf, CommandError> {
    files::absolute(path).map_err(service)
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct PathRequest {
    path: String,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct ListRequest {
    path: String,
    depth: Option<usize>,
    pattern: Option<String>,
    limit: Option<usize>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct SearchRequest {
    path: String,
    pattern: String,
    glob: Option<String>,
    ignore_case: Option<bool>,
    limit: Option<usize>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct MoveRequest {
    from: String,
    to: String,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct RunRequest {
    id: String,
    cwd: String,
    command: String,
    timeout_seconds: Option<u64>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct IdRequest {
    id: String,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct DetachRequest {
    id: String,
    job: String,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct JobStartRequest {
    id: String,
    cwd: String,
    command: String,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct JobReadRequest {
    id: String,
    from: u64,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct StartServerRequest {
    id: String,
    command: String,
    #[serde(default)]
    args: Vec<String>,
    #[serde(default)]
    env: HashMap<String, String>,
    cwd: Option<String>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct SendRequest {
    id: String,
    line: String,
}

/// Where a chat outside any project works.
#[tauri::command(rename = "workspace.home")]
pub fn workspace_home(app: AppHandle) -> Result<String, CommandError> {
    let home = app
        .path()
        .home_dir()
        .map_err(|error| service(format!("no home directory: {error}")))?;

    Ok(home.to_string_lossy().into_owned())
}

#[tauri::command(rename = "workspace.scratch")]
pub fn workspace_scratch(app: AppHandle) -> Result<String, CommandError> {
    let folder = crate::scratch::folder(&app).map_err(service)?;

    Ok(folder.to_string_lossy().into_owned())
}

#[tauri::command(rename = "workspace.list")]
pub async fn workspace_list(request: ListRequest) -> Result<Listing, CommandError> {
    let root = absolute(&request.path)?;

    tauri::async_runtime::spawn_blocking(move || {
        files::list(
            &root,
            request.depth.unwrap_or(1).min(32),
            request.pattern.as_deref(),
            request.limit.unwrap_or(500).min(20_000),
        )
    })
    .await
    .map_err(|error| service(error.to_string()))?
    .map_err(service)
}

#[tauri::command(rename = "workspace.read_text")]
pub async fn workspace_read_text(request: PathRequest) -> Result<TextFile, CommandError> {
    let path = absolute(&request.path)?;

    tauri::async_runtime::spawn_blocking(move || files::read_text(&path))
        .await
        .map_err(|error| service(error.to_string()))?
        .map_err(service)
}

#[tauri::command(rename = "workspace.read_bytes")]
pub async fn workspace_read_bytes(request: PathRequest) -> Result<Response, CommandError> {
    let path = absolute(&request.path)?;
    let bytes =
        tauri::async_runtime::spawn_blocking(move || files::read_bytes(&path, MAX_READ_BYTES))
            .await
            .map_err(|error| service(error.to_string()))?
            .map_err(service)?;

    Ok(Response::new(InvokeResponseBody::Raw(bytes)))
}

/// Missing folders are made.
#[tauri::command(rename = "workspace.write_bytes")]
pub async fn workspace_write_bytes(request: Request<'_>) -> Result<u64, CommandError> {
    let path = request
        .headers()
        .get(PATH_HEADER)
        .and_then(|value| value.to_str().ok())
        .and_then(|value| BASE64_STANDARD.decode(value).ok())
        .and_then(|bytes| String::from_utf8(bytes).ok())
        .ok_or_else(|| {
            CommandError::service("workspace.write_bytes needs a base64 UTF-8 x-path header")
        })?;
    let path = absolute(&path)?;
    let InvokeBody::Raw(bytes) = request.body() else {
        return Err(CommandError::service(
            "workspace.write_bytes takes the bytes as a raw body",
        ));
    };
    let bytes = bytes.clone();

    tauri::async_runtime::spawn_blocking(move || files::write(&path, &bytes))
        .await
        .map_err(|error| service(error.to_string()))?
        .map_err(service)
}

#[tauri::command(rename = "workspace.make_folder")]
pub fn workspace_make_folder(request: PathRequest) -> Result<(), CommandError> {
    files::make_folder(&absolute(&request.path)?).map_err(service)
}

#[tauri::command(rename = "workspace.move")]
pub fn workspace_move(request: MoveRequest) -> Result<(), CommandError> {
    files::rename(&absolute(&request.from)?, &absolute(&request.to)?).map_err(service)
}

#[tauri::command(rename = "workspace.trash")]
pub async fn workspace_trash(request: PathRequest) -> Result<(), CommandError> {
    let path = absolute(&request.path)?;

    tauri::async_runtime::spawn_blocking(move || files::trash(&path))
        .await
        .map_err(|error| service(error.to_string()))?
        .map_err(service)
}

#[tauri::command(rename = "workspace.info")]
pub fn workspace_info(request: PathRequest) -> Result<PathInfo, CommandError> {
    Ok(files::info(&absolute(&request.path)?))
}

#[tauri::command(rename = "workspace.search")]
pub async fn workspace_search(request: SearchRequest) -> Result<Matches, CommandError> {
    let root = absolute(&request.path)?;

    tauri::async_runtime::spawn_blocking(move || {
        files::search(
            &root,
            &request.pattern,
            request.glob.as_deref(),
            request.ignore_case.unwrap_or(false),
            request.limit.unwrap_or(100).min(2000),
        )
    })
    .await
    .map_err(|error| service(error.to_string()))?
    .map_err(service)
}

#[tauri::command(rename = "workspace.run")]
pub async fn workspace_run(
    runs: State<'_, Runs>,
    jobs: State<'_, Jobs>,
    request: RunRequest,
) -> Result<RunResult, CommandError> {
    let cwd = absolute(&request.cwd)?;
    let timeout = Duration::from_secs(
        request
            .timeout_seconds
            .unwrap_or(120)
            .clamp(1, MAX_RUN_SECONDS),
    );

    run::run(&runs, &jobs, &request.id, &cwd, &request.command, timeout)
        .await
        .map_err(service)
}

#[tauri::command(rename = "workspace.cancel_run")]
pub fn workspace_cancel_run(runs: State<'_, Runs>, request: IdRequest) -> bool {
    runs.cancel(&request.id)
}

/// The run goes on as background job `job` (the user interrupted with a new message); false when it already ended.
#[tauri::command(rename = "workspace.detach_run")]
pub fn workspace_detach_run(
    runs: State<'_, Runs>,
    request: DetachRequest,
    ended: Channel<JobEnded>,
) -> bool {
    runs.detach(&request.id, &request.job, ended)
}

/// Async so it runs on the Tokio runtime: the job's pipes and their reader tasks need its reactor.
#[tauri::command(rename = "workspace.job_start")]
pub async fn workspace_job_start(
    jobs: State<'_, Jobs>,
    request: JobStartRequest,
    ended: Channel<JobEnded>,
) -> Result<(), CommandError> {
    let cwd = absolute(&request.cwd)?;

    jobs.start(&request.id, &cwd, &request.command, ended)
        .map_err(service)
}

#[tauri::command(rename = "workspace.job_read")]
pub fn workspace_job_read(
    jobs: State<'_, Jobs>,
    request: JobReadRequest,
) -> Result<JobOutput, CommandError> {
    jobs.read(&request.id, request.from).map_err(service)
}

/// With everything it started; false when it was not running.
#[tauri::command(rename = "workspace.job_stop")]
pub fn workspace_job_stop(jobs: State<'_, Jobs>, request: IdRequest) -> bool {
    jobs.stop(&request.id)
}

#[tauri::command(rename = "workspace.pick_folder")]
pub async fn workspace_pick_folder() -> Result<Option<String>, CommandError> {
    let picked = rfd::AsyncFileDialog::new().pick_folder().await;

    Ok(picked.map(|folder| folder.path().to_string_lossy().into_owned()))
}

#[tauri::command(rename = "workspace.open")]
pub fn workspace_open(request: PathRequest) -> Result<(), CommandError> {
    let path = absolute(&request.path)?;

    if !path.exists() {
        return Err(service(format!("'{}' does not exist", path.display())));
    }

    crate::filesystem::open_in_browser(&path.to_string_lossy())
        .map_err(|error| service(format!("cannot open '{}': {error}", path.display())))
}

/// Async so it runs on the Tokio runtime: the server's pipes and the tasks that read them need its reactor.
#[tauri::command(rename = "mcp_stdio.start")]
pub async fn mcp_stdio_start(
    servers: State<'_, Servers>,
    request: StartServerRequest,
    events: Channel<ServerEvent>,
) -> Result<(), CommandError> {
    let cwd = request.cwd.as_deref().map(PathBuf::from);
    let spawn = Spawn {
        program: &request.command,
        args: &request.args,
        env: &request.env,
        cwd: cwd.as_deref(),
    };

    servers.start(&request.id, spawn, events).map_err(service)
}

#[tauri::command(rename = "mcp_stdio.send")]
pub async fn mcp_stdio_send(
    servers: State<'_, Servers>,
    request: SendRequest,
) -> Result<(), CommandError> {
    servers
        .send(&request.id, &request.line)
        .await
        .map_err(service)
}

#[tauri::command(rename = "mcp_stdio.stop")]
pub async fn mcp_stdio_stop(
    servers: State<'_, Servers>,
    request: IdRequest,
) -> Result<(), CommandError> {
    servers.stop(&request.id);

    Ok(())
}
