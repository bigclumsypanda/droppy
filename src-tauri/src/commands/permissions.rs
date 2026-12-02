//! What the system lets Droppy do (`system::permissions`), for the first-run setup.

use tauri::AppHandle;

use crate::system::permissions::{self, Access, AccessState};

use crate::security::error::CommandError;

#[tauri::command(rename = "permissions.list")]
pub fn permissions_list() -> Vec<AccessState> {
    permissions::current().list()
}

#[tauri::command(rename = "permissions.ask")]
pub fn permissions_ask(access: Access) -> Result<(), CommandError> {
    permissions::current()
        .ask(access)
        .map_err(CommandError::service)
}

/// macOS hands a running program the screen only after it started again.
#[tauri::command(rename = "permissions.restart")]
pub fn permissions_restart(app: AppHandle) {
    app.restart()
}
