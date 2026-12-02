//! What the system has to let Droppy do before it can hear, see and act: macOS asks the user for each of these in
//! Privacy & Security; Windows asks for none of them, so its list is empty and the first-run setup shows no step.

#[cfg(target_os = "macos")]
mod macos;
#[cfg(not(target_os = "macos"))]
mod none;

use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum Access {
    /// Voice input.
    Microphone,
    /// Pictures of windows, observer mode and the computer's sound.
    ScreenRecording,
    /// Clicks, keys and the controls of other programs.
    Accessibility,
    /// The knock and the user taking over from the agent.
    InputMonitoring,
}

/// Only a system that asks makes these; Windows lists none.
#[cfg_attr(not(target_os = "macos"), allow(dead_code))]
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum Grant {
    Granted,
    /// The system's own question can still be shown.
    NotAsked,
    /// Only the user can change it, in the system's settings.
    Missing,
}

#[cfg_attr(not(target_os = "macos"), allow(dead_code))]
#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AccessState {
    pub access: Access,
    pub grant: Grant,
}

pub trait Permissions: Send + Sync {
    fn list(&self) -> Vec<AccessState>;

    /// Shows the system's own question where it still can, else opens the page in the system's settings where the
    /// user turns it on.
    fn ask(&self, access: Access) -> Result<(), String>;
}

pub fn current() -> Box<dyn Permissions> {
    #[cfg(target_os = "macos")]
    return Box::new(macos::PrivacySettings);

    #[cfg(not(target_os = "macos"))]
    return Box::new(none::NothingAsked);
}
