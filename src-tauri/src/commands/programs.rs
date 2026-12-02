//! Programs are found the way a terminal would find them, as Zed and other ACP clients do.

use std::collections::HashMap;

/// Null when not found; a `${DROPPY_DIR}` path is looked for beside Droppy.
#[tauri::command(rename = "programs.find")]
pub async fn programs_find(names: Vec<String>) -> HashMap<String, Option<String>> {
    tauri::async_runtime::spawn_blocking(move || {
        names
            .into_iter()
            .map(|name| {
                let found = which::which(crate::workspace::stdio::expand(&name))
                    .ok()
                    .map(|path| path.to_string_lossy().into_owned());

                (name, found)
            })
            .collect()
    })
    .await
    .unwrap_or_default()
}
