//! So a key chosen in Droppy's settings is the key heard here.

const LETTERS: [&str; 26] = [
    "KeyA", "KeyB", "KeyC", "KeyD", "KeyE", "KeyF", "KeyG", "KeyH", "KeyI", "KeyJ", "KeyK", "KeyL",
    "KeyM", "KeyN", "KeyO", "KeyP", "KeyQ", "KeyR", "KeyS", "KeyT", "KeyU", "KeyV", "KeyW", "KeyX",
    "KeyY", "KeyZ",
];
const DIGITS: [&str; 10] = [
    "Digit0", "Digit1", "Digit2", "Digit3", "Digit4", "Digit5", "Digit6", "Digit7", "Digit8",
    "Digit9",
];
const NUMPAD: [&str; 10] = [
    "Numpad0", "Numpad1", "Numpad2", "Numpad3", "Numpad4", "Numpad5", "Numpad6", "Numpad7",
    "Numpad8", "Numpad9",
];
const FUNCTION: [&str; 24] = [
    "F1", "F2", "F3", "F4", "F5", "F6", "F7", "F8", "F9", "F10", "F11", "F12", "F13", "F14", "F15",
    "F16", "F17", "F18", "F19", "F20", "F21", "F22", "F23", "F24",
];

/// Raw input tells both sides with one key: Shift is told apart by its scan code, Ctrl and Alt by the extended flag
/// their right keys send.
pub fn sided(key: u16, scan: u16, extended: bool) -> u32 {
    const SHIFT: u16 = 0x10;
    const CONTROL: u16 = 0x11;
    const ALT: u16 = 0x12;
    const RIGHT_SHIFT_SCAN: u16 = 0x36;

    match key {
        SHIFT if scan == RIGHT_SHIFT_SCAN => 0xA1,
        SHIFT => 0xA0,
        CONTROL if extended => 0xA3,
        CONTROL => 0xA2,
        ALT if extended => 0xA5,
        ALT => 0xA4,
        other => u32::from(other),
    }
}

pub fn of(code: u32) -> Option<&'static str> {
    let index = |first: u32| (code - first) as usize;

    match code {
        0x41..=0x5A => LETTERS.get(index(0x41)).copied(),
        0x30..=0x39 => DIGITS.get(index(0x30)).copied(),
        0x60..=0x69 => NUMPAD.get(index(0x60)).copied(),
        0x70..=0x87 => FUNCTION.get(index(0x70)).copied(),
        _ => named(code),
    }
}

fn named(code: u32) -> Option<&'static str> {
    Some(match code {
        0xA2 => "ControlLeft",
        0xA3 => "ControlRight",
        0xA0 => "ShiftLeft",
        0xA1 => "ShiftRight",
        0xA4 => "AltLeft",
        0xA5 => "AltRight",
        0x5B => "MetaLeft",
        0x5C => "MetaRight",
        0x14 => "CapsLock",
        0x20 => "Space",
        0x09 => "Tab",
        0x1B => "Escape",
        0x0D => "Enter",
        0x08 => "Backspace",
        0x25 => "ArrowLeft",
        0x26 => "ArrowUp",
        0x27 => "ArrowRight",
        0x28 => "ArrowDown",
        0x2D => "Insert",
        0x2E => "Delete",
        0x24 => "Home",
        0x23 => "End",
        0x21 => "PageUp",
        0x22 => "PageDown",
        0x91 => "ScrollLock",
        0x13 => "Pause",
        0x90 => "NumLock",
        0x5D => "ContextMenu",
        0xC0 => "Backquote",
        0xBD => "Minus",
        0xBB => "Equal",
        0xDB => "BracketLeft",
        0xDD => "BracketRight",
        0xDC => "Backslash",
        0xBA => "Semicolon",
        0xDE => "Quote",
        0xBC => "Comma",
        0xBE => "Period",
        0xBF => "Slash",
        _ => return None,
    })
}

#[cfg(test)]
mod tests {
    #[test]
    fn both_sided_keys_get_their_side() {
        assert_eq!(
            super::of(super::sided(0x10, 0x2A, false)),
            Some("ShiftLeft")
        );
        assert_eq!(
            super::of(super::sided(0x10, 0x36, false)),
            Some("ShiftRight")
        );
        assert_eq!(
            super::of(super::sided(0x11, 0x1D, false)),
            Some("ControlLeft")
        );
        assert_eq!(
            super::of(super::sided(0x11, 0x1D, true)),
            Some("ControlRight")
        );
        assert_eq!(super::of(super::sided(0x12, 0x38, false)), Some("AltLeft"));
        assert_eq!(super::of(super::sided(0x12, 0x38, true)), Some("AltRight"));
        assert_eq!(super::of(super::sided(0x14, 0x3A, false)), Some("CapsLock"));
    }
}
