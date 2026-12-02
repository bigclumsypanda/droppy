use std::time::Duration;

use serde::{Deserialize, Serialize};
use tauri::State;

use crate::desktop::frames::Sheet;
use crate::desktop::glance::Glance;
use crate::desktop::typing::Via;
use crate::desktop::worker::Desktop;
use crate::desktop::{Action, Look, Shot, WindowInfo};
use crate::security::error::CommandError;

const DEFAULT_LIMIT: usize = 120;
const MAX_LIMIT: usize = 300;
const DEFAULT_SIDE: u32 = 1280;
/// Smaller: observer mode looks often.
const GLANCE_SIDE: u32 = 1024;
/// A window that keeps moving is taken as it is.
const SETTLE_MAX_MS: u64 = 1300;
const FRAMES: u32 = 6;
const FRAMES_EVERY_MS: u64 = 200;
const FRAMES_SIDE: u32 = 1600;
/// 8 × 8: more would be too small to see.
const MAX_FRAMES: u32 = 64;
/// A sheet is about motion, not a time-lapse that holds the hands for minutes.
const MAX_FRAMES_EVERY_MS: u64 = 5000;

fn failed(message: String) -> CommandError {
    CommandError::service(message)
}

fn held(with: Option<&str>) -> Result<Vec<enigo::Key>, String> {
    with.map_or_else(|| Ok(Vec::new()), crate::desktop::keys::modifiers)
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct LookRequest {
    window: Option<String>,
    find: Option<String>,
    limit: Option<usize>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct LookAnswer {
    look: Look,
    windows: Vec<WindowInfo>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct WindowRequest {
    window: String,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct ActRequest {
    number: Option<usize>,
    /// Without `number`: its words, or a menu path (`View > Show > Hidden items`).
    name: Option<String>,
    action: Action,
    text: Option<String>,
    /// "ctrl" or "shift" to pick one more thing of a list.
    with: Option<String>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct KeysRequest {
    keys: Option<String>,
    text: Option<String>,
    #[serde(default)]
    via: Via,
    layout: Option<String>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct PointerRequest {
    x: f64,
    y: f64,
    action: String,
    to_x: Option<f64>,
    to_y: Option<f64>,
    amount: Option<i32>,
    /// The point is in the last close-up's pixels, not the last whole picture's.
    zoomed: Option<bool>,
    with: Option<String>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct ShotRequest {
    window: Option<String>,
    numbered: Option<bool>,
    max_side: Option<u32>,
    /// A part of the last picture to see up close: left, top, right, bottom in its pixels.
    region: Option<[f64; 4]>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct GlanceRequest {
    max_side: Option<u32>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct AfterRequest {
    window: Option<String>,
    max_ms: Option<u64>,
    max_side: Option<u32>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AfterAnswer {
    look: Look,
    windows: Vec<WindowInfo>,
    /// Off the same frame; none for a minimized window.
    shot: Option<Shot>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct FramesRequest {
    window: Option<String>,
    /// Nothing brought forward (observer mode).
    #[serde(default)]
    screen: bool,
    count: Option<u32>,
    every_ms: Option<u64>,
    max_side: Option<u32>,
}

#[tauri::command(rename = "desktop.windows")]
pub async fn desktop_windows(desktop: State<'_, Desktop>) -> Result<Vec<WindowInfo>, CommandError> {
    desktop.run(|hands| hands.windows()).await.map_err(failed)
}

#[tauri::command(rename = "desktop.look")]
pub async fn desktop_look(
    desktop: State<'_, Desktop>,
    request: LookRequest,
) -> Result<LookAnswer, CommandError> {
    let limit = request.limit.unwrap_or(DEFAULT_LIMIT).clamp(1, MAX_LIMIT);

    desktop
        .run(move |hands| hands.look(request.window.as_deref(), request.find.as_deref(), limit))
        .await
        .map(|(look, windows)| LookAnswer { look, windows })
        .map_err(failed)
}

#[tauri::command(rename = "desktop.focus")]
pub async fn desktop_focus(
    desktop: State<'_, Desktop>,
    request: WindowRequest,
) -> Result<WindowInfo, CommandError> {
    desktop
        .run(move |hands| hands.focus(&request.window))
        .await
        .map_err(failed)
}

#[tauri::command(rename = "desktop.act")]
pub async fn desktop_act(
    desktop: State<'_, Desktop>,
    request: ActRequest,
) -> Result<String, CommandError> {
    desktop
        .run(move |hands| {
            let held = held(request.with.as_deref())?;

            hands.holding(held, |hands| {
                match (request.number, request.name.as_deref()) {
                    (Some(number), _) => hands.act(number, request.action, request.text.as_deref()),
                    (None, Some(name)) => {
                        hands.act_named(name, request.action, request.text.as_deref())
                    }
                    (None, None) => {
                        Err("give n (a number of screen_look) or name (its words)".into())
                    }
                }
            })
        })
        .await
        .map_err(failed)
}

#[tauri::command(rename = "desktop.keys")]
pub async fn desktop_keys(
    desktop: State<'_, Desktop>,
    request: KeysRequest,
) -> Result<String, CommandError> {
    desktop
        .run(move |hands| {
            hands.keys(
                request.keys.as_deref(),
                request.text.as_deref(),
                request.via,
                request.layout.as_deref(),
            )
        })
        .await
        .map_err(failed)
}

#[tauri::command(rename = "desktop.pointer")]
pub async fn desktop_pointer(
    desktop: State<'_, Desktop>,
    request: PointerRequest,
) -> Result<String, CommandError> {
    let to = request.to_x.zip(request.to_y);

    desktop
        .run(move |hands| {
            let held = held(request.with.as_deref())?;

            hands.pointer(
                (request.x, request.y),
                &request.action,
                to,
                request.amount,
                request.zoomed.unwrap_or(false),
                &held,
            )
        })
        .await
        .map_err(failed)
}

/// None wipes them.
#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct MarkRequest {
    marks: Vec<crate::desktop::hands::sketching::MarkRequest>,
}

#[tauri::command(rename = "desktop.mark")]
pub async fn desktop_mark(
    desktop: State<'_, Desktop>,
    request: MarkRequest,
) -> Result<String, CommandError> {
    desktop
        .run(move |hands| hands.mark(&request.marks))
        .await
        .map_err(failed)
}

#[tauri::command(rename = "desktop.shot")]
pub async fn desktop_shot(
    desktop: State<'_, Desktop>,
    request: ShotRequest,
) -> Result<Shot, CommandError> {
    let side = request.max_side.unwrap_or(DEFAULT_SIDE).clamp(320, 2000);

    desktop
        .run(move |hands| match request.region {
            Some(region) => hands.zoom(region, side),
            None => hands.shot(
                request.window.as_deref(),
                request.numbered.unwrap_or(true),
                side,
            ),
        })
        .await
        .map_err(failed)
}

#[tauri::command(rename = "desktop.after")]
pub async fn desktop_after(
    desktop: State<'_, Desktop>,
    request: AfterRequest,
) -> Result<AfterAnswer, CommandError> {
    let max = Duration::from_millis(request.max_ms.unwrap_or(SETTLE_MAX_MS));
    let side = request.max_side.unwrap_or(DEFAULT_SIDE).clamp(320, 2000);

    desktop
        .run(move |hands| hands.after(request.window.as_deref(), max, DEFAULT_LIMIT, side))
        .await
        .map(|(look, windows, shot)| AfterAnswer {
            look,
            windows,
            shot,
        })
        .map_err(failed)
}

#[tauri::command(rename = "desktop.frames")]
pub async fn desktop_frames(
    desktop: State<'_, Desktop>,
    request: FramesRequest,
) -> Result<Sheet, CommandError> {
    let count = request.count.unwrap_or(FRAMES).clamp(2, MAX_FRAMES);
    let every = Duration::from_millis(
        request
            .every_ms
            .unwrap_or(FRAMES_EVERY_MS)
            .min(MAX_FRAMES_EVERY_MS),
    );
    let side = request.max_side.unwrap_or(FRAMES_SIDE).clamp(320, 2000);

    desktop
        .run(move |hands| {
            if request.screen {
                hands.glance_frames(count, every, side)
            } else {
                hands.frames(request.window.as_deref(), count, every, side)
            }
        })
        .await
        .map_err(failed)
}

#[tauri::command(rename = "desktop.glance")]
pub async fn desktop_glance(
    desktop: State<'_, Desktop>,
    request: GlanceRequest,
) -> Result<Glance, CommandError> {
    let side = request.max_side.unwrap_or(GLANCE_SIDE).clamp(320, 2000);

    desktop
        .run(move |hands| hands.glance(side))
        .await
        .map_err(failed)
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct WindowArrangeRequest {
    action: String,
    window: Option<String>,
    x: Option<i32>,
    y: Option<i32>,
    width: Option<i32>,
    height: Option<i32>,
    screen: Option<usize>,
}

#[tauri::command(rename = "desktop.window")]
pub async fn desktop_window(
    desktop: State<'_, Desktop>,
    request: WindowArrangeRequest,
) -> Result<WindowDone, CommandError> {
    let ask = crate::desktop::hands::WindowAsk {
        action: request.action,
        window: request.window,
        x: request.x,
        y: request.y,
        width: request.width,
        height: request.height,
        screen: request.screen,
    };

    desktop
        .run(move |hands| {
            hands
                .arrange(&ask)
                .map(|(done, window)| WindowDone { done, window })
        })
        .await
        .map_err(failed)
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct OpenAppRequest {
    name: Option<String>,
    path: Option<String>,
    args: Option<String>,
    cwd: Option<String>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct WindowDone {
    done: String,
    window: Option<WindowInfo>,
}

#[tauri::command(rename = "desktop.open_app")]
pub async fn desktop_open_app(
    desktop: State<'_, Desktop>,
    request: OpenAppRequest,
) -> Result<WindowDone, CommandError> {
    desktop
        .run(move |hands| {
            hands
                .open_app(
                    request.name.as_deref(),
                    request.path.as_deref(),
                    request.args.as_deref(),
                    request.cwd.as_deref(),
                )
                .map(|opened| WindowDone {
                    done: opened.done,
                    window: opened.window,
                })
        })
        .await
        .map_err(failed)
}

#[tauri::command(rename = "desktop.clipboard_read")]
pub async fn desktop_clipboard_read() -> Result<crate::desktop::clipboard::Held, CommandError> {
    tauri::async_runtime::spawn_blocking(crate::desktop::clipboard::read)
        .await
        .map_err(|error| failed(error.to_string()))?
        .map_err(failed)
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct ClipboardWriteRequest {
    text: Option<String>,
    files: Option<Vec<String>>,
}

#[tauri::command(rename = "desktop.clipboard_write")]
pub async fn desktop_clipboard_write(request: ClipboardWriteRequest) -> Result<(), CommandError> {
    tauri::async_runtime::spawn_blocking(move || match (request.text, request.files) {
        (Some(text), None) => crate::desktop::clipboard::write_text(&text),
        (None, Some(files)) => crate::desktop::clipboard::write_files(&files),
        _ => Err("give text or files, one of them".into()),
    })
    .await
    .map_err(|error| failed(error.to_string()))?
    .map_err(failed)
}
