use serde::{Deserialize, Serialize};
use tauri::{AppHandle, State};

use crate::launcher::{self, Summon};
use crate::security::error::CommandError;
use crate::startup::{self, Launch, Startup};

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct ConfigureRequest {
    summon: Summon,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct HotkeyRequest {
    hotkey: crate::hotkeys::Hotkey,
    /// `Ctrl+Alt+KeyC`, or none.
    keys: Option<String>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct PromptsRequest {
    prompts: Vec<crate::hotkeys::PromptTrigger>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct DismissRequest {
    give_back: bool,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct LaunchAnswer {
    hidden: bool,
}

#[tauri::command(rename = "launcher.configure")]
pub fn launcher_configure(app: AppHandle, request: ConfigureRequest) -> Result<(), CommandError> {
    launcher::configure(&app, request.summon).map_err(CommandError::service)
}

#[tauri::command(rename = "hotkey.set")]
pub fn hotkey_set(app: AppHandle, request: HotkeyRequest) -> Result<(), CommandError> {
    crate::hotkeys::configure(&app, request.hotkey, request.keys.as_deref())
        .map_err(CommandError::service)
}

#[tauri::command(rename = "hotkey.set_prompts")]
pub fn hotkey_set_prompts(app: AppHandle, request: PromptsRequest) -> Result<(), CommandError> {
    crate::hotkeys::configure_prompts(&app, request.prompts).map_err(CommandError::service)
}

#[tauri::command(rename = "launcher.submit")]
pub fn launcher_submit(app: AppHandle, request: launcher::Ask) {
    launcher::submit(&app, request);
}

#[tauri::command(rename = "launcher.dismiss")]
pub fn launcher_dismiss(app: AppHandle, request: DismissRequest) {
    launcher::dismiss(&app, request.give_back);
}

#[tauri::command(rename = "launcher.summon")]
pub fn launcher_summon(app: AppHandle) {
    launcher::toggle(&app);
}

#[tauri::command(rename = "startup.launch")]
pub fn startup_launch(launch: State<'_, Launch>) -> LaunchAnswer {
    LaunchAnswer {
        hidden: launch.hidden(),
    }
}

#[tauri::command(rename = "startup.read")]
pub fn startup_read() -> Result<Startup, CommandError> {
    startup::read().map_err(CommandError::service)
}

#[tauri::command(rename = "startup.write")]
pub fn startup_write(request: Startup) -> Result<Startup, CommandError> {
    startup::write(&request).map_err(CommandError::service)
}
