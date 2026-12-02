//! A press asks the main window, which knows the state (observer mode, the chat on screen), as Droppy's menu does.

use std::collections::HashMap;
use std::sync::Mutex;

use serde::Deserialize;
use tauri::{AppHandle, Emitter, Manager};
use tauri_plugin_global_shortcut::{GlobalShortcutExt, Shortcut};

use crate::launcher::{self, Knocked, Summon};

#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum Hotkey {
    Observer,
    Record,
    Screenshot,
    Stop,
    Listen,
}

impl Hotkey {
    fn request(self) -> &'static str {
        match self {
            Self::Observer => "observer",
            Self::Record => "record",
            Self::Screenshot => "screenshot",
            Self::Stop => "stop",
            Self::Listen => "press",
        }
    }
}

#[derive(Default)]
pub struct Hotkeys {
    held: Mutex<HashMap<Hotkey, Shortcut>>,
    /// The user's prompt shortcuts, by id.
    prompts: Mutex<Vec<(String, Shortcut)>>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct PromptTrigger {
    id: String,
    trigger: Summon,
}

/// `Ctrl+Alt+KeyC`, or none. One another program holds is refused with a reason.
pub fn configure(app: &AppHandle, hotkey: Hotkey, keys: Option<&str>) -> Result<(), String> {
    let hotkeys = app.state::<Hotkeys>();

    if let Some(old) = hotkeys
        .held
        .lock()
        .ok()
        .and_then(|mut held| held.remove(&hotkey))
    {
        let _ = app.global_shortcut().unregister(old);
    }

    let Some(keys) = keys.map(str::trim).filter(|keys| !keys.is_empty()) else {
        return Ok(());
    };

    let shortcut = launcher::register(app, keys)?;

    if let Ok(mut held) = hotkeys.held.lock() {
        held.insert(hotkey, shortcut);
    }

    Ok(())
}

/// All at once, replacing the earlier ones. Those another program holds are refused together; the rest work.
pub fn configure_prompts(app: &AppHandle, prompts: Vec<PromptTrigger>) -> Result<(), String> {
    let hotkeys = app.state::<Hotkeys>();
    let mut held = hotkeys.prompts.lock().map_err(|error| error.to_string())?;

    for (_, old) in held.drain(..) {
        let _ = app.global_shortcut().unregister(old);
    }

    let mut knocks = Vec::new();
    let mut refused = Vec::new();

    for PromptTrigger { id, trigger } in prompts {
        match trigger {
            Summon::Off => {}
            Summon::Knock { key, times } => {
                knocks.push((Knocked::Prompt(id), launcher::knock(key, times)));
            }
            Summon::Shortcut { keys } => match launcher::register(app, &keys) {
                Ok(shortcut) => held.push((id, shortcut)),
                Err(error) => refused.push(error),
            },
        }
    }

    launcher::set_knocks(app, |knocked| matches!(knocked, Knocked::Prompt(_)), knocks)?;

    if refused.is_empty() {
        Ok(())
    } else {
        Err(refused.join("; "))
    }
}

/// True when it is one of these.
pub fn pressed(app: &AppHandle, shortcut: &Shortcut) -> bool {
    let hotkey = app.state::<Hotkeys>().held.lock().ok().and_then(|held| {
        held.iter()
            .find(|(_, held)| held.id() == shortcut.id())
            .map(|(hotkey, _)| *hotkey)
    });

    if let Some(hotkey) = hotkey {
        let _ = app.emit_to("main", "overlay:request", hotkey.request());

        return true;
    }

    let prompt = app.state::<Hotkeys>().prompts.lock().ok().and_then(|held| {
        held.iter()
            .find(|(_, held)| held.id() == shortcut.id())
            .map(|(id, _)| id.clone())
    });

    if let Some(id) = &prompt {
        let _ = app.emit_to("main", launcher::PROMPT_EVENT, id);
    }

    prompt.is_some()
}

#[cfg(test)]
mod tests {
    use super::Hotkey;

    #[test]
    fn each_hotkey_asks_the_main_window_for_its_own_request() {
        let names: Vec<Hotkey> =
            serde_json::from_str(r#"["observer","record","screenshot","stop","listen"]"#)
                .expect("names");

        assert_eq!(
            names
                .iter()
                .map(|hotkey| hotkey.request())
                .collect::<Vec<_>>(),
            ["observer", "record", "screenshot", "stop", "press"]
        );
    }
}
