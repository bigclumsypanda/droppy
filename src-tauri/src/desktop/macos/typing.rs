//! Text as real key presses of the session's keyboard layout, as a hand types it: a program that reads the keys
//! themselves (Calculator, a game, a 3D editor) gets them. A character the layout does not have goes as a bare
//! character. The layout is read off the system (`UCKeyTranslate`), so its own alphabet comes out of its own keys.

use std::collections::HashMap;
use std::ffi::c_void;
use std::time::Duration;

use objc2_core_foundation::{CFData, CFRetained, CFString, CFType};
use objc2_core_graphics::{
    CGEvent, CGEventFlags, CGEventSource, CGEventSourceStateID, CGEventTapLocation,
};

use super::layouts::on_main;
use crate::desktop::typing::Typed;

type Source = c_void;

#[link(name = "Carbon", kind = "framework")]
extern "C" {
    fn TISCopyCurrentKeyboardLayoutInputSource() -> *mut Source;
    fn TISGetInputSourceProperty(source: *mut Source, key: &CFString) -> *const CFType;
    fn LMGetKbdType() -> u8;
    fn UCKeyTranslate(
        layout: *const u8,
        virtual_key: u16,
        action: u16,
        modifiers: u32,
        keyboard_type: u32,
        options: u32,
        dead_key_state: *mut u32,
        max_length: usize,
        actual_length: *mut usize,
        unicode: *mut u16,
    ) -> i32;

    static kTISPropertyUnicodeKeyLayoutData: &'static CFString;
}

const KEY_DOWN: u16 = 0;
const NO_DEAD_KEYS: u32 = 1;
/// The Carbon modifier bits shifted right by 8, as `UCKeyTranslate` takes them.
const SHIFT: u32 = 0x02;
const OPTION: u32 = 0x08;
/// The fewer modifiers a character needs, the more programs take it: plain first.
const MODIFIERS: [u32; 4] = [0, SHIFT, OPTION, SHIFT | OPTION];
const RETURN: u16 = 36;
const TAB: u16 = 48;
/// Programs drop keys that come faster than they read them.
const BETWEEN_KEYS: Duration = Duration::from_millis(8);

#[derive(Clone, Copy)]
struct Press {
    code: u16,
    modifiers: u32,
}

/// None when the layout cannot be read (an input method with no key layout, or the main thread busy): the caller types
/// bare characters then.
pub fn type_text(text: &str) -> Option<Result<Typed, String>> {
    let keys = layout_keys()?;
    let source = CGEventSource::new(CGEventSourceStateID::HIDSystemState);
    let mut typed = Typed::default();

    for character in text.chars() {
        let press = match character {
            '\n' | '\r' => Some(Press {
                code: RETURN,
                modifiers: 0,
            }),
            '\t' => Some(Press {
                code: TAB,
                modifiers: 0,
            }),
            other => keys.get(&other).copied(),
        };

        let posted = match press {
            Some(press) => {
                typed.keys += 1;
                post(source.as_deref(), press.code, flags(press.modifiers), None)
            }
            None => {
                typed.bare += 1;
                post(source.as_deref(), 0, CGEventFlags::empty(), Some(character))
            }
        };

        if let Err(error) = posted {
            return Some(Err(error));
        }

        std::thread::sleep(BETWEEN_KEYS);
    }

    Some(Ok(typed))
}

fn flags(modifiers: u32) -> CGEventFlags {
    let mut flags = CGEventFlags::empty();

    if modifiers & SHIFT != 0 {
        flags |= CGEventFlags::MaskShift;
    }

    if modifiers & OPTION != 0 {
        flags |= CGEventFlags::MaskAlternate;
    }

    flags
}

/// `bare`: the character rides on the event itself, whatever key it names.
fn post(
    source: Option<&CGEventSource>,
    code: u16,
    flags: CGEventFlags,
    bare: Option<char>,
) -> Result<(), String> {
    for down in [true, false] {
        let event = CGEvent::new_keyboard_event(source, code, down)
            .ok_or("the system did not make a key event")?;

        CGEvent::set_flags(Some(&event), flags);

        if let Some(character) = bare {
            let mut units = [0u16; 2];
            let units = character.encode_utf16(&mut units);

            // SAFETY: the pointer and length describe `units`, alive for the call.
            unsafe {
                CGEvent::keyboard_set_unicode_string(Some(&event), units.len() as _, units.as_ptr())
            };
        }

        CGEvent::post(CGEventTapLocation::HIDEventTap, Some(&event));
    }

    Ok(())
}

/// What each key of the session's layout writes, read on the main thread as the system wants.
fn layout_keys() -> Option<HashMap<char, Press>> {
    let (data, keyboard_type) = on_main(|| {
        // SAFETY: a copied source hands over one reference, released by `CFRetained`.
        let source = std::ptr::NonNull::new(
            unsafe { TISCopyCurrentKeyboardLayoutInputSource() }.cast::<CFType>(),
        )
        .map(|source| unsafe { CFRetained::from_raw(source) })?;
        // SAFETY: the property of a layout source is a `CFData` it owns; its bytes are copied before it goes.
        let data = unsafe {
            TISGetInputSourceProperty(
                CFRetained::as_ptr(&source).as_ptr().cast(),
                kTISPropertyUnicodeKeyLayoutData,
            )
            .cast::<CFData>()
            .as_ref()
        }?;

        // SAFETY: a plain query of the keyboard's kind.
        Some((data.to_vec(), u32::from(unsafe { LMGetKbdType() })))
    })
    .flatten()?;

    let mut keys = HashMap::new();

    for modifiers in MODIFIERS {
        for code in 0..128u16 {
            if let Some(character) = translate(&data, code, modifiers, keyboard_type) {
                keys.entry(character).or_insert(Press { code, modifiers });
            }
        }
    }

    (!keys.is_empty()).then_some(keys)
}

fn translate(layout: &[u8], code: u16, modifiers: u32, keyboard_type: u32) -> Option<char> {
    let mut dead = 0u32;
    let mut length = 0usize;
    let mut units = [0u16; 4];

    // SAFETY: `layout` is a whole `UCKeyboardLayout`; the output buffer and its length match.
    let status = unsafe {
        UCKeyTranslate(
            layout.as_ptr(),
            code,
            KEY_DOWN,
            modifiers,
            keyboard_type,
            NO_DEAD_KEYS,
            &mut dead,
            units.len(),
            &mut length,
            units.as_mut_ptr(),
        )
    };

    if status != 0 || length != 1 {
        return None;
    }

    char::from_u32(u32::from(units[0])).filter(|character| !character.is_control())
}
