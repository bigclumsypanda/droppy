//! Each character goes as its key (with Shift when needed, Caps Lock taken into account), as a person's typing
//! arrives. A character the layout lacks is typed on another installed layout that has it (switched for it, and back
//! at the end). Only a character no layout reaches without AltGr goes as a bare Unicode one.

use std::mem::size_of;
use std::time::Duration;

use windows::Win32::UI::Input::KeyboardAndMouse::{
    GetKeyState, MapVirtualKeyExW, SendInput, VkKeyScanExW, HKL, INPUT, INPUT_0, INPUT_KEYBOARD,
    KEYBDINPUT, KEYBD_EVENT_FLAGS, KEYEVENTF_KEYUP, KEYEVENTF_UNICODE, MAPVK_VK_TO_VSC,
    VIRTUAL_KEY, VK_CAPITAL, VK_RETURN, VK_SHIFT, VK_TAB,
};
use windows::Win32::UI::WindowsAndMessaging::GetForegroundWindow;

use super::layouts;
use crate::desktop::typing::Typed;

/// A program reading its input per frame (Blender) keeps up.
const BETWEEN: Duration = Duration::from_millis(6);

pub fn type_text(text: &str) -> Result<Typed, String> {
    let front = unsafe { GetForegroundWindow() };

    // A window that does not tell its layout gets characters: no layout can turn them into others.
    let Some(thread) = layouts::input_thread(front) else {
        return as_characters(text);
    };

    let home = layouts::of_thread(thread);
    let mut refused: Vec<HKL> = Vec::new();
    let installed = layouts::installed();
    let mut borrowed: Vec<HKL> = Vec::new();
    let caps = unsafe { GetKeyState(i32::from(VK_CAPITAL.0)) } & 1 != 0;
    let mut current = home;
    let mut typed = Typed::default();

    let outcome = (|| {
        for character in text.chars() {
            let wanted = layout_for(character, current, &installed, &refused);

            if let Some(layout) = wanted.filter(|layout| *layout != current) {
                if !layouts::switch(front, thread, layout) {
                    // Not asked again for the rest of the text: its characters go as characters.
                    refused.push(layout);
                } else {
                    current = layout;

                    if layout != home && !borrowed.contains(&layout) {
                        borrowed.push(layout);
                    }
                }
            }

            let events = match key_of(character, current) {
                Some((key, shift)) => {
                    typed.keys += 1;
                    let shift = shift != (caps && character.is_alphabetic());

                    press(key, shift, current)
                }
                None => {
                    typed.bare += 1;

                    bare(character)
                }
            };

            send(&events)?;

            std::thread::sleep(BETWEEN);
        }

        Ok(())
    })();

    // The window gets back the layout the user had in it.
    if current != home {
        layouts::switch(front, thread, home);
    }

    if !borrowed.is_empty() {
        typed.layout = Some(layouts::name(home));
        typed.borrowed = borrowed.into_iter().map(layouts::name).collect();
    }

    outcome.map(|()| typed)
}

/// The one in use when it has it, else the first installed one that does.
fn layout_for(character: char, current: HKL, installed: &[HKL], refused: &[HKL]) -> Option<HKL> {
    if key_of(character, current).is_some() {
        return Some(current);
    }

    installed
        .iter()
        .copied()
        .filter(|layout| !refused.contains(layout))
        .find(|layout| key_of(character, *layout).is_some())
}

/// Enter and Tab as their keys, for a window whose layout is not known.
fn as_characters(text: &str) -> Result<Typed, String> {
    for character in text.chars() {
        let events = match character {
            '\n' => press(VK_RETURN, false, HKL::default()),
            '\t' => press(VK_TAB, false, HKL::default()),
            _ => bare(character),
        };

        send(&events)?;
        std::thread::sleep(BETWEEN);
    }

    Ok(Typed {
        bare: text.chars().count(),
        unknown_layout: true,
        ..Typed::default()
    })
}

fn send(events: &[INPUT]) -> Result<(), String> {
    let sent = unsafe { SendInput(events, size_of::<INPUT>() as i32) };

    if sent as usize == events.len() {
        Ok(())
    } else {
        Err("the keys could not be sent (a window of higher rights is in front?)".to_string())
    }
}

/// And whether it needs Shift; none when the layout lacks it.
fn key_of(character: char, layout: HKL) -> Option<(VIRTUAL_KEY, bool)> {
    match character {
        '\n' => return Some((VK_RETURN, false)),
        '\t' => return Some((VK_TAB, false)),
        _ => {}
    }

    let unit = u16::try_from(u32::from(character)).ok()?;
    let found = unsafe { VkKeyScanExW(unit, layout) };

    if found == -1 {
        return None;
    }

    let key = VIRTUAL_KEY((found & 0xff) as u16);
    let modifiers = (found >> 8) & 0xff;

    // Ctrl or Alt (AltGr) would turn a press into a shortcut in many programs: those go bare.
    (modifiers & !1 == 0).then_some((key, modifiers & 1 != 0))
}

fn press(key: VIRTUAL_KEY, shift: bool, layout: HKL) -> Vec<INPUT> {
    let mut events = Vec::with_capacity(4);

    if shift {
        events.push(keyboard(VK_SHIFT, layout, KEYBD_EVENT_FLAGS(0)));
    }

    events.push(keyboard(key, layout, KEYBD_EVENT_FLAGS(0)));
    events.push(keyboard(key, layout, KEYEVENTF_KEYUP));

    if shift {
        events.push(keyboard(VK_SHIFT, layout, KEYEVENTF_KEYUP));
    }

    events
}

fn keyboard(key: VIRTUAL_KEY, layout: HKL, flags: KEYBD_EVENT_FLAGS) -> INPUT {
    let scan = unsafe { MapVirtualKeyExW(u32::from(key.0), MAPVK_VK_TO_VSC, Some(layout)) };

    INPUT {
        r#type: INPUT_KEYBOARD,
        Anonymous: INPUT_0 {
            ki: KEYBDINPUT {
                wVk: key,
                wScan: scan as u16,
                dwFlags: flags,
                time: 0,
                dwExtraInfo: 0,
            },
        },
    }
}

fn bare(character: char) -> Vec<INPUT> {
    let mut units = [0u16; 2];

    character
        .encode_utf16(&mut units)
        .iter()
        .flat_map(|&unit| {
            [
                unicode(unit, KEYBD_EVENT_FLAGS(0)),
                unicode(unit, KEYEVENTF_KEYUP),
            ]
        })
        .collect()
}

fn unicode(unit: u16, flags: KEYBD_EVENT_FLAGS) -> INPUT {
    INPUT {
        r#type: INPUT_KEYBOARD,
        Anonymous: INPUT_0 {
            ki: KEYBDINPUT {
                wVk: VIRTUAL_KEY(0),
                wScan: unit,
                dwFlags: KEYEVENTF_UNICODE | flags,
                time: 0,
                dwExtraInfo: 0,
            },
        },
    }
}
