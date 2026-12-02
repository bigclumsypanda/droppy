//! `Platform` is the one trait that differs between systems (Windows: UI Automation and Windows.Media.Ocr; macOS:
//! Accessibility, the window server's list and Vision). Numbering, the text the agent reads, mouse and keys, pictures
//! and marks are shared (`hands`). Everything runs on one worker thread, which owns the platform's objects.

use serde::{Deserialize, Serialize};

// Built where the shared hands run (Windows and macOS); `lib.rs` leaves it out elsewhere.

pub mod clipboard;
pub mod frames;
pub mod glance;
pub mod hands;
pub mod hooks;
pub mod keys;
mod look_text;
#[cfg(target_os = "macos")]
pub(crate) mod macos;
mod marks;
mod motion;
mod pictures;
pub mod programs;
mod reach;
#[cfg(any(windows, test))]
mod readings;
pub mod recorder;
pub mod screens;
pub mod settle;
pub mod sketch;
pub mod typing;
#[cfg(not(any(windows, target_os = "macos")))]
mod unsupported;
#[cfg(windows)]
mod windows;
pub mod worker;

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct WindowInfo {
    pub handle: i64,
    pub title: String,
    /// E.g. `blender.exe`.
    pub app: String,
    pub minimized: bool,
    pub bounds: Bounds,
}

/// Physical pixels on Windows, points on macOS.
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, Serialize)]
pub struct Bounds {
    pub x: i32,
    pub y: i32,
    pub width: i32,
    pub height: i32,
}

impl Bounds {
    pub fn center(&self) -> (i32, i32) {
        (self.x + self.width / 2, self.y + self.height / 2)
    }

    pub fn is_empty(&self) -> bool {
        self.width <= 0 || self.height <= 0
    }

    pub fn contains(&self, (x, y): (i32, i32)) -> bool {
        x >= self.x && x < self.x + self.width && y >= self.y && y < self.y + self.height
    }

    pub fn intersects(&self, other: &Bounds) -> bool {
        self.x < other.x + other.width
            && other.x < self.x + self.width
            && self.y < other.y + other.height
            && other.y < self.y + self.height
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum ControlKind {
    Interactive,
    /// Named only while there is room.
    Label,
    /// A named container (a toolbar, a dialog): not numbered.
    Heading,
}

#[derive(Debug, Clone)]
pub struct Control {
    /// For `Platform::act`.
    pub index: usize,
    pub kind: ControlKind,
    pub role: String,
    pub name: String,
    pub value: Option<String>,
    pub states: Vec<&'static str>,
    pub bounds: Bounds,
}

#[derive(Debug, Clone)]
pub struct Word {
    pub text: String,
    pub bounds: Bounds,
    pub line: usize,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum Action {
    Click,
    Double,
    Right,
    Hover,
    Focus,
    /// Replaces what is there.
    Set,
    /// Clicks it, then types `text`.
    Type,
    Toggle,
    Expand,
    Collapse,
    Select,
    /// The pointer goes there and the place lights up; nothing is pressed.
    Point,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Arrange {
    Front,
    Minimize,
    Maximize,
    Restore,
    /// As its close button does: it may ask first (unsaved work).
    Close,
    /// The visible frame, restored first when maximized or minimized.
    Place(Bounds),
}

pub enum Acted {
    Done(String),
    ClickAt((i32, i32)),
}

pub trait Platform {
    /// Topmost first, without Droppy's own.
    fn windows(&mut self) -> Result<Vec<WindowInfo>, String>;
    fn focus(&mut self, handle: i64) -> Result<(), String>;
    /// None where unknown.
    fn popups(&mut self, _owner: i64) -> Vec<Bounds> {
        Vec::new()
    }
    /// In reading order, kept for `act`.
    fn controls(&mut self, handle: i64) -> Result<Vec<Control>, String>;
    fn act(&mut self, index: usize, action: Action, text: Option<&str>) -> Result<Acted, String>;
    /// `origin`: the picture's top-left corner on the screen.
    fn read_text(
        &mut self,
        picture: &image::RgbaImage,
        origin: (i32, i32),
    ) -> Result<Vec<Word>, String>;
    /// As the window's keyboard layout would; none where the shared hands type it instead.
    fn type_text(&mut self, _text: &str) -> Option<Result<typing::Typed, String>> {
        None
    }
    /// Text for a window that does not is pasted.
    fn tells_layout(&mut self) -> bool {
        true
    }
    /// As a line of its look; none where unknown.
    fn keyboard(&mut self, _handle: i64) -> Option<String> {
        None
    }
    /// Physical pixels of the whole desktop, any screen; none where the shared hands move it themselves.
    fn move_pointer(&mut self, _point: (i32, i32)) -> Option<Result<(), String>> {
        None
    }
    /// `wanted`: "en", "uk-UA"; answers the layout it took.
    fn set_keyboard(&mut self, _handle: i64, _wanted: &str) -> Result<String, String> {
        Err("switching the keyboard layout is not supported on this system yet".into())
    }
    /// As administrator: the system lets none of Droppy's clicks, keys or control actions into it. False where unknown.
    fn above_us(&mut self, _handle: i64) -> bool {
        false
    }
    /// 96 is 100 %; none where unknown.
    fn dpi(&mut self, _handle: i64) -> Option<u32> {
        None
    }
    /// None where the list of windows tells (its first).
    fn in_front(&mut self, _handle: i64) -> Option<bool> {
        None
    }
    /// The one under `point` for the mouse, the one in front for keys (`None`).
    fn receiver(&mut self, _point: Option<(i32, i32)>) -> Option<i64> {
        None
    }
    /// Without bringing it forward unless asked to.
    fn arrange(&mut self, _handle: i64, _how: Arrange) -> Result<(), String> {
        Err("moving and sizing windows is not supported on this system yet".into())
    }
    fn maximized(&mut self, _handle: i64) -> Option<bool> {
        None
    }
    /// The main one first; one that knows the work area says it too.
    fn screens(&mut self) -> Vec<screens::Screen> {
        screens::all()
    }
    fn process_of(&mut self, _handle: i64) -> Option<u32> {
        None
    }
    fn programs(&mut self) -> Result<Vec<programs::Program>, String> {
        Err("starting programs by name is not supported on this system yet; use run_command".into())
    }
    /// The started process's id, where the system tells it.
    fn open(&mut self, _what: &programs::Opening) -> Result<Option<u32>, String> {
        Err("starting programs is not supported on this system yet; use run_command".into())
    }
}

/// A control the platform keeps, or words read off the picture.
#[derive(Debug, Clone, Copy)]
pub enum Target {
    Control { index: usize, bounds: Bounds },
    Words { bounds: Bounds },
}

impl Target {
    pub fn bounds(&self) -> Bounds {
        match self {
            Target::Control { bounds, .. } | Target::Words { bounds } => *bounds,
        }
    }
}

/// Base64 JPEG.
#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Shot {
    pub data: String,
    pub width: u32,
    pub height: u32,
    /// None for a picture no pointer aims at.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub frame: Option<ShotInfo>,
}

/// Lets an aim be checked.
#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ShotInfo {
    /// The window (or the close-up's region) in screen pixels.
    pub screen_width: u32,
    pub screen_height: u32,
    /// 2 when shrunk to half, 0.33 for a close-up enlarged three times.
    pub per_pixel: f64,
    /// 125 when Windows enlarges it by a quarter; none where unknown.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub scale_percent: Option<u32>,
    /// In the picture's pixels; none when off the picture.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub pointer: Option<[i32; 2]>,
    pub numbered: bool,
    /// Still moving when pictured (an animation, a video): what moves may be elsewhere now.
    pub moving: bool,
    /// The last close-up taken again after an action aimed in it, not the whole window.
    pub close_up: bool,
}

/// `#7 button "Save"`.
#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Look {
    pub window: WindowInfo,
    pub text: String,
    pub numbered: usize,
    /// Shown by a look narrowed by `find` (all of them without `find`).
    pub matched: usize,
    /// More than the text could hold.
    pub more: usize,
}
