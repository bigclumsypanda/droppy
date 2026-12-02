//! Chords apart by spaces, keys of a chord joined by `+` ("ctrl+shift+n tab enter"). A punctuation mark alone is
//! typed as text: sent as a key it would land wherever the layout puts that key (a Cyrillic layout has a letter where English has
//! "."). Held with a modifier ("ctrl+."), it is the key in its US place, where shortcuts are made for.

use enigo::Key;

use super::typing::letter_key;

pub struct Chord {
    pub held: Vec<Key>,
    pub key: Key,
    /// Typed as text, through the window's keyboard layout.
    pub typed: Option<char>,
}

pub fn parse(keys: &str) -> Result<Vec<Chord>, String> {
    keys.split_whitespace()
        .map(|chord| {
            let mut names: Vec<&str> = chord.split('+').filter(|name| !name.is_empty()).collect();
            let last = names
                .pop()
                .ok_or_else(|| format!("\"{chord}\" names no key"))?;
            let held = names.into_iter().map(key).collect::<Result<Vec<_>, _>>()?;
            let typed = punctuation(last).filter(|_| held.is_empty());

            Ok(Chord {
                held,
                key: key(last)?,
                typed,
            })
        })
        .collect()
}

/// Modifiers only: "ctrl", "shift", "ctrl+shift", "cmd".
pub fn modifiers(with: &str) -> Result<Vec<Key>, String> {
    with.split(['+', ' '])
        .filter(|name| !name.is_empty())
        .map(|name| match key(name)? {
            held @ (Key::Control | Key::Shift | Key::Alt | Key::Meta) => Ok(held),
            _ => Err(format!(
                "with holds only ctrl, shift, alt or cmd (win), not \"{name}\""
            )),
        })
        .collect()
}

pub fn names(held: &[Key]) -> String {
    held.iter()
        .map(|key| match key {
            Key::Control => "ctrl",
            Key::Shift => "shift",
            Key::Alt => "alt",
            _ if cfg!(target_os = "macos") => "cmd",
            _ => "win",
        })
        .collect::<Vec<_>>()
        .join("+")
}

fn key(name: &str) -> Result<Key, String> {
    let lower = name.to_lowercase();
    let named = match lower.as_str() {
        "ctrl" | "control" => Key::Control,
        "shift" => Key::Shift,
        "alt" | "option" => Key::Alt,
        "win" | "meta" | "cmd" | "super" => Key::Meta,
        "enter" | "return" => Key::Return,
        "tab" => Key::Tab,
        "esc" | "escape" => Key::Escape,
        "backspace" => Key::Backspace,
        "delete" | "del" => Key::Delete,
        "space" => Key::Space,
        "home" => Key::Home,
        "end" => Key::End,
        "pageup" => Key::PageUp,
        "pagedown" => Key::PageDown,
        "up" => Key::UpArrow,
        "down" => Key::DownArrow,
        "left" => Key::LeftArrow,
        "right" => Key::RightArrow,
        "f1" => Key::F1,
        "f2" => Key::F2,
        "f3" => Key::F3,
        "f4" => Key::F4,
        "f5" => Key::F5,
        "f6" => Key::F6,
        "f7" => Key::F7,
        "f8" => Key::F8,
        "f9" => Key::F9,
        "f10" => Key::F10,
        "f11" => Key::F11,
        "f12" => Key::F12,
        _ => {
            let mut characters = name.chars();

            return match (characters.next(), characters.next()) {
                (Some(character), None) => Ok(english_place(character).unwrap_or_else(|| letter_key(character))),
                _ => Err(format!("unknown key \"{name}\"; use names like ctrl, shift, alt, win, enter, tab, esc, f3, up, or one character")),
            };
        }
    };

    Ok(named)
}

fn punctuation(name: &str) -> Option<char> {
    let mut characters = name.chars();

    match (characters.next(), characters.next()) {
        (Some(character), None) if character.is_ascii_punctuation() => Some(character),
        _ => None,
    }
}

/// For shortcuts; none elsewhere or on another system.
fn english_place(character: char) -> Option<Key> {
    #[cfg(target_os = "windows")]
    {
        // VK_OEM_* codes of the US layout's punctuation keys.
        let code: u32 = match character {
            ';' => 0xBA,
            '=' => 0xBB,
            ',' => 0xBC,
            '-' => 0xBD,
            '.' => 0xBE,
            '/' => 0xBF,
            '`' => 0xC0,
            '[' => 0xDB,
            '\\' => 0xDC,
            ']' => 0xDD,
            '\'' => 0xDE,
            _ => return None,
        };

        Some(Key::Other(code))
    }

    #[cfg(target_os = "macos")]
    {
        mac_place(character)
            .filter(|_| character.is_ascii_punctuation())
            .map(Key::Other)
    }

    #[cfg(not(any(target_os = "windows", target_os = "macos")))]
    {
        let _ = character;
        None
    }
}

/// Carbon's `kVK_ANSI_*` codes: letters, digits and punctuation.
#[cfg(target_os = "macos")]
pub(super) fn mac_place(character: char) -> Option<u32> {
    const LETTERS: [u32; 26] = [
        0x00, 0x0B, 0x08, 0x02, 0x0E, 0x03, 0x05, 0x04, 0x22, 0x26, 0x28, 0x25, 0x2E, 0x2D, 0x1F,
        0x23, 0x0C, 0x0F, 0x01, 0x11, 0x20, 0x09, 0x0D, 0x07, 0x10, 0x06,
    ];
    const DIGITS: [u32; 10] = [0x1D, 0x12, 0x13, 0x14, 0x15, 0x17, 0x16, 0x1A, 0x1C, 0x19];

    let character = character.to_ascii_lowercase();

    Some(match character {
        'a'..='z' => LETTERS[(character as u8 - b'a') as usize],
        '0'..='9' => DIGITS[(character as u8 - b'0') as usize],
        ';' => 0x29,
        '=' => 0x18,
        ',' => 0x2B,
        '-' => 0x1B,
        '.' => 0x2F,
        '/' => 0x2C,
        '`' => 0x32,
        '[' => 0x21,
        '\\' => 0x2A,
        ']' => 0x1E,
        '\'' => 0x27,
        _ => return None,
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_punctuation_mark_alone_is_typed_and_held_with_a_modifier_is_a_key() {
        let chords = parse("s z 0 . 1 ctrl+. enter").expect("parses");
        let typed: Vec<Option<char>> = chords.iter().map(|chord| chord.typed).collect();

        assert_eq!(typed, [None, None, None, Some('.'), None, None, None]);
        assert_eq!(chords[5].held, [Key::Control]);
    }

    #[test]
    fn a_click_holds_modifiers_only() {
        assert_eq!(
            modifiers("ctrl+shift").expect("parses"),
            [Key::Control, Key::Shift]
        );
        assert_eq!(names(&[Key::Control, Key::Shift]), "ctrl+shift");
        assert!(modifiers("ctrl+s").is_err());
    }
}
