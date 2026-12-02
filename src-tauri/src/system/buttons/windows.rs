//! Swapped buttons of a left-handed mouse included.

use windows::Win32::UI::Input::KeyboardAndMouse::{
    GetAsyncKeyState, VK_LBUTTON, VK_MBUTTON, VK_RBUTTON,
};

use super::Buttons;

pub struct WindowsButtons;

impl Buttons for WindowsButtons {
    fn any_down(&self) -> bool {
        [VK_LBUTTON, VK_RBUTTON, VK_MBUTTON]
            .into_iter()
            // The high bit: held now.
            .any(|button| unsafe { GetAsyncKeyState(i32::from(button.0)) } < 0)
    }
}
