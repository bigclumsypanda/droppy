//! No permission is needed to read them.

use objc2_core_graphics::{CGEventSource, CGEventSourceStateID, CGMouseButton};

use super::Buttons;

pub struct MacButtons;

impl Buttons for MacButtons {
    fn any_down(&self) -> bool {
        [
            CGMouseButton::Left,
            CGMouseButton::Right,
            CGMouseButton::Center,
        ]
        .into_iter()
        .any(|button| {
            CGEventSource::button_state(CGEventSourceStateID::CombinedSessionState, button)
        })
    }
}
