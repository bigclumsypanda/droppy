//! A system whose mouse buttons Droppy cannot read yet: none is ever down, so the window follows the pointer only.

use super::Buttons;

pub struct Unsupported;

impl Buttons for Unsupported {
    fn any_down(&self) -> bool {
        false
    }
}
