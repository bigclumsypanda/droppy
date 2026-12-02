use serde::Deserialize;
use tauri::AppHandle;

use crate::overlay::{self, Hold};
use crate::security::error::CommandError;

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct FloatingRequest {
    enabled: bool,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct HoldRequest {
    hold: Hold,
    on: bool,
}

#[tauri::command(rename = "overlay.set_floating")]
pub fn overlay_set_floating(app: AppHandle, request: FloatingRequest) {
    overlay::set_floating(&app, request.enabled);
}

/// Idempotent within a turn; `hands` once it takes the mouse or the keys.
#[tauri::command(rename = "overlay.begin_control")]
pub fn overlay_begin_control(app: AppHandle, hands: Option<bool>) {
    overlay::begin_control(&app, hands.unwrap_or(true));
    #[cfg(any(target_os = "windows", target_os = "macos"))]
    overlay::takeover::watch(&app);
}

#[tauri::command(rename = "overlay.end_control")]
pub fn overlay_end_control(app: AppHandle) {
    overlay::end_control(&app);
}

#[tauri::command(rename = "overlay.open_main")]
pub fn overlay_open_main(app: AppHandle) {
    overlay::open_main(&app);
}

/// It follows the pointer while the button is held.
#[tauri::command(rename = "overlay.drag_droppy")]
pub fn overlay_drag_droppy(app: AppHandle) {
    overlay::drag::drag(&app);
}

/// Until Droppy next goes to the background.
#[tauri::command(rename = "overlay.hide_droppy")]
pub fn overlay_hide_droppy(app: AppHandle) {
    overlay::hide_droppy(&app);
}

#[tauri::command(rename = "overlay.hold")]
pub fn overlay_hold(app: AppHandle, request: HoldRequest) {
    overlay::hold(&app, request.hold, request.on);
}

/// The main window's saved choices: pinned or not, and its size.
#[tauri::command(rename = "overlay.configure_droppy")]
pub fn overlay_configure_droppy(app: AppHandle, request: overlay::DroppySettings) {
    overlay::configure(&app, request);
}

/// Its page asks when it starts.
#[tauri::command(rename = "overlay.droppy_settings")]
pub fn overlay_droppy_settings(app: AppHandle) -> overlay::DroppySettings {
    overlay::droppy_settings(&app)
}

/// None: the page shows no companion now.
#[tauri::command(rename = "overlay.companion_spot")]
pub fn overlay_companion_spot(app: AppHandle, request: SpotRequest) {
    overlay::set_companion_spot(&app, request.spot);
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct SpotRequest {
    spot: Option<overlay::CompanionSpot>,
}

/// Only there does the window take the mouse.
#[tauri::command(rename = "overlay.droppy_hit")]
pub fn overlay_droppy_hit(app: AppHandle, request: HitRequest) {
    overlay::set_droppy_shapes(&app, request.shapes);
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct HitRequest {
    shapes: Vec<overlay::DroppyShape>,
}

#[tauri::command(rename = "overlay.droppy_menu")]
pub fn overlay_droppy_menu(app: AppHandle) -> Result<(), CommandError> {
    crate::droppy_menu::show(&app).map_err(|error| CommandError::service(error.to_string()))
}
