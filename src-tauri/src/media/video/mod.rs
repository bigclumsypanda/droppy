//! The system's own decoders know codecs a pure-Rust decoder does not, and use the GPU.

use serde::Serialize;

#[cfg(target_os = "macos")]
mod macos;
#[cfg(target_os = "macos")]
pub use self::macos::{frames, probe};

#[cfg(target_os = "windows")]
mod windows;
#[cfg(target_os = "windows")]
pub use self::windows::{frames, probe};

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Pictures {
    /// As shown, in pixels.
    pub width: u32,
    pub height: u32,
    /// Seconds, when the file tells.
    pub duration: Option<f64>,
    pub frame_rate: Option<f64>,
}
