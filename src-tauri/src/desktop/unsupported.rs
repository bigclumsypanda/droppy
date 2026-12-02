//! No platform module on this system: the shared hands still work (mouse, keys, screen pictures); reading windows
//! does not.

use super::{Acted, Action, Control, Platform, WindowInfo, Word};

const NOT_YET: &str = "reading windows is not supported on this system yet";

pub struct Unsupported;

impl Platform for Unsupported {
    fn windows(&mut self) -> Result<Vec<WindowInfo>, String> {
        Err(NOT_YET.into())
    }

    fn focus(&mut self, _handle: i64) -> Result<(), String> {
        Err(NOT_YET.into())
    }

    fn controls(&mut self, _handle: i64) -> Result<Vec<Control>, String> {
        Err(NOT_YET.into())
    }

    fn act(
        &mut self,
        _index: usize,
        _action: Action,
        _text: Option<&str>,
    ) -> Result<Acted, String> {
        Err(NOT_YET.into())
    }

    fn read_text(
        &mut self,
        _picture: &image::RgbaImage,
        _origin: (i32, i32),
    ) -> Result<Vec<Word>, String> {
        Err(NOT_YET.into())
    }
}
