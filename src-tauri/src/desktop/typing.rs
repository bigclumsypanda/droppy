//! By default each character the window's layout has goes as a key press (programs that read raw keys, like Blender
//! or a game, see only those) and the rest as bare characters. `paste` puts the whole text on the clipboard, presses
//! the paste chord and gives the clipboard back.

use std::time::Duration;

use enigo::{Direction, Enigo, Key, Keyboard};
use serde::Deserialize;

use super::Platform;

/// The program reads the clipboard within this long after the paste chord.
const PASTE_SETTLE: Duration = Duration::from_millis(250);
/// A program takes this long to run a line before the next one comes.
const LINE_SETTLE: Duration = Duration::from_millis(120);

#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum Via {
    #[default]
    Keys,
    Paste,
}

#[derive(Debug, Default, PartialEq, Eq)]
pub struct Typed {
    pub keys: usize,
    /// A program reading raw keys may miss these.
    pub bare: usize,
    pub pasted: usize,
    /// The window's own layout, when some characters were typed on others.
    pub layout: Option<String>,
    /// Installed layouts the window was switched to for characters its own lacks, and back.
    pub borrowed: Vec<String>,
    /// The window does not tell its layout, so everything went as characters.
    pub unknown_layout: bool,
    /// Where the system types them itself (macOS); none where keys are matched to the layout.
    pub characters: usize,
}

impl Typed {
    pub fn describe(&self) -> String {
        if self.pasted > 0 && self.unknown_layout {
            return format!(
                "pasted {} characters line by line, Enter between lines (this window does not tell its keyboard layout, so typed keys could come out in another alphabet; the clipboard is given back)",
                self.pasted
            );
        }

        if self.pasted > 0 {
            return format!("pasted {} characters", self.pasted);
        }

        if self.characters > 0 {
            return format!(
                "typed {} characters (as characters, whatever the keyboard layout; a program that reads raw keys, such as a game or a 3D editor, may miss them: then use via \"paste\")",
                self.characters
            );
        }

        if self.unknown_layout {
            return format!(
                "typed {} characters as characters (this window does not tell its keyboard layout, so none could come out in another alphabet)",
                self.bare
            );
        }

        let typed = match (self.keys, self.bare) {
            (keys, 0) => format!("typed {keys} characters as key presses"),
            (0, bare) => format!(
                "typed {bare} characters as bare characters (no installed keyboard layout has them): a program that reads raw keys (a 3D editor, a game, a terminal) may not get them; if they did not arrive, send the text with via \"paste\""
            ),
            (keys, bare) => format!(
                "typed {keys} characters as key presses and {bare} as bare characters (no installed keyboard layout has those; a program that reads raw keys may miss them, then use via \"paste\")"
            ),
        };

        match &self.layout {
            Some(layout) if !self.borrowed.is_empty() => format!(
                "{typed}; the characters the {layout} layout lacks went on {} and the window is back on {layout}",
                self.borrowed.join(", ")
            ),
            _ => typed,
        }
    }
}

pub fn type_text(
    platform: &mut dyn Platform,
    input: &mut Enigo,
    text: &str,
    via: Via,
) -> Result<Typed, String> {
    // A line ends with one Enter, whichever way the text wrote it.
    let text = text.replace("\r\n", "\n").replace('\r', "\n");

    if via == Via::Keys && !platform.tells_layout() {
        return paste_lines(input, &text).map(|typed| Typed {
            unknown_layout: true,
            ..typed
        });
    }

    match via {
        Via::Paste => paste(input, &text),
        Via::Keys => platform.type_text(&text).unwrap_or_else(|| {
            input.text(&text).map_err(|error| error.to_string())?;

            Ok(Typed {
                characters: text.chars().count(),
                ..Typed::default()
            })
        }),
    }
}

/// Whatever the keyboard layout writes on it ("ctrl+v" with a Cyrillic layout on).
pub fn letter_key(character: char) -> Key {
    #[cfg(target_os = "windows")]
    if character.is_ascii_alphanumeric() {
        // Windows names the letter and digit keys by their uppercase ASCII codes.
        return Key::Other(u32::from(character.to_ascii_uppercase()));
    }

    #[cfg(target_os = "macos")]
    if let Some(code) =
        super::keys::mac_place(character).filter(|_| character.is_ascii_alphanumeric())
    {
        // macOS names keys by their place: the key the US layout writes this letter on.
        return Key::Other(code);
    }

    Key::Unicode(character.to_ascii_lowercase())
}

/// Each line pasted, then Enter: a console runs what it is given line by line, and no keyboard layout is involved.
fn paste_lines(input: &mut Enigo, text: &str) -> Result<Typed, String> {
    let lines: Vec<&str> = text.split('\n').collect();
    for (index, line) in lines.iter().enumerate() {
        if !line.is_empty() {
            paste(input, line)?;
        }

        if index + 1 < lines.len() {
            input
                .key(Key::Return, Direction::Click)
                .map_err(|error| error.to_string())?;
            std::thread::sleep(LINE_SETTLE);
        }
    }

    Ok(Typed {
        pasted: text.chars().count(),
        ..Typed::default()
    })
}

/// Command on macOS, Ctrl elsewhere.
pub(super) fn shortcut_modifier() -> Key {
    if cfg!(target_os = "macos") {
        Key::Meta
    } else {
        Key::Control
    }
}

fn paste(input: &mut Enigo, text: &str) -> Result<Typed, String> {
    let mut clipboard = arboard::Clipboard::new()
        .map_err(|error| format!("the clipboard is not available: {error}"))?;
    let kept = clipboard.get_text().ok();

    clipboard
        .set_text(text)
        .map_err(|error| format!("the clipboard did not take the text: {error}"))?;

    let modifier = shortcut_modifier();
    let chord = (|| {
        input.key(modifier, Direction::Press)?;
        input.key(letter_key('v'), Direction::Click)?;
        input.key(modifier, Direction::Release)
    })();

    std::thread::sleep(PASTE_SETTLE);

    if let Some(kept) = kept {
        let _ = clipboard.set_text(kept);
    }

    chord.map_err(|error| error.to_string())?;

    Ok(Typed {
        pasted: text.chars().count(),
        ..Typed::default()
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn says_how_the_text_went() {
        let keys = Typed {
            keys: 3,
            ..Typed::default()
        };
        let bare = Typed {
            bare: 2,
            ..Typed::default()
        };
        let mixed = Typed {
            keys: 3,
            bare: 1,
            ..Typed::default()
        };

        assert_eq!(keys.describe(), "typed 3 characters as key presses");
        assert!(bare.describe().contains("via \"paste\""));
        assert!(Typed {
            characters: 4,
            ..Typed::default()
        }
        .describe()
        .starts_with("typed 4 characters (as characters, whatever the keyboard layout"));
        assert!(mixed
            .describe()
            .starts_with("typed 3 characters as key presses and 1 as bare"));
        assert_eq!(
            Typed {
                pasted: 5,
                ..Typed::default()
            }
            .describe(),
            "pasted 5 characters"
        );

        let borrowed = Typed {
            keys: 9,
            layout: Some("uk-UA".into()),
            borrowed: vec!["en-US".into()],
            ..Typed::default()
        };

        assert_eq!(
            borrowed.describe(),
            "typed 9 characters as key presses; the characters the uk-UA layout lacks went on en-US and the window is back on uk-UA"
        );
    }
}
