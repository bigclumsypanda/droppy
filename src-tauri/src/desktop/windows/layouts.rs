//! Switching is done the way the language bar does: the window is asked, and takes it once its input thread has it.

use std::time::Duration;

use windows::Win32::Foundation::{HWND, LPARAM, WPARAM};
use windows::Win32::Globalization::LCIDToLocaleName;
use windows::Win32::UI::Input::KeyboardAndMouse::{
    GetKeyboardLayout, GetKeyboardLayoutList, SendInput, HKL, INPUT, INPUT_0, INPUT_KEYBOARD,
    KEYBDINPUT, KEYBD_EVENT_FLAGS, KEYEVENTF_KEYUP, VIRTUAL_KEY, VK_LWIN, VK_SPACE,
};
use windows::Win32::UI::WindowsAndMessaging::{
    GetAncestor, GetClassNameW, GetForegroundWindow, GetGUIThreadInfo, GetWindowThreadProcessId,
    PostMessageW, GA_ROOT, GUITHREADINFO, WM_INPUTLANGCHANGEREQUEST,
};

/// Or the window keeps its own.
const SWITCH_CHECKS: u32 = 20;
/// A console window names its client program's thread, not the one that reads its keys.
const CONSOLE_CLASS: &str = "ConsoleWindowClass";
const SWITCH_CHECK: Duration = Duration::from_millis(10);

const ALIASES: [(&str, &str); 8] = [
    ("english", "en"),
    ("russian", "ru"),
    ("ukrainian", "uk"),
    ("ua", "uk"),
    ("german", "de"),
    ("french", "fr"),
    ("spanish", "es"),
    ("polish", "pl"),
];

pub fn thread_of(window: HWND) -> u32 {
    unsafe { GetWindowThreadProcessId(window, None) }
}

/// Its layout is the window's. None for a console window (it names its client program's thread, and its own layout
/// cannot be read) and for one whose named thread does not run it.
pub fn input_thread(window: HWND) -> Option<u32> {
    let named = thread_of(window);

    (!is_console(window) && runs(named, window)).then_some(named)
}

fn is_console(window: HWND) -> bool {
    let mut class = [0u16; 64];
    let length = unsafe { GetClassNameW(window, &mut class) };

    usize::try_from(length)
        .is_ok_and(|length| String::from_utf16_lossy(&class[..length]) == CONSOLE_CLASS)
}

fn runs(thread: u32, window: HWND) -> bool {
    let mut info = GUITHREADINFO {
        cbSize: std::mem::size_of::<GUITHREADINFO>() as u32,
        ..Default::default()
    };

    unsafe { GetGUIThreadInfo(thread, &mut info) }.is_ok()
        && !info.hwndActive.is_invalid()
        && unsafe { GetAncestor(info.hwndActive, GA_ROOT) } == window
}

pub fn of_thread(thread: u32) -> HKL {
    unsafe { GetKeyboardLayout(thread) }
}

pub fn installed() -> Vec<HKL> {
    let count = unsafe { GetKeyboardLayoutList(None) };
    let mut layouts = vec![HKL::default(); usize::try_from(count).unwrap_or(0)];
    let filled = unsafe { GetKeyboardLayoutList(Some(&mut layouts)) };

    layouts.truncate(usize::try_from(filled).unwrap_or(0));
    layouts
}

/// "en-US", "uk-UA".
pub fn name(layout: HKL) -> String {
    let language = (layout.0 as usize & 0xffff) as u32;
    let mut tag = [0u16; 85];
    let length = unsafe { LCIDToLocaleName(language, Some(&mut tag), 0) };

    match usize::try_from(length) {
        Ok(length) if length > 1 => String::from_utf16_lossy(&tag[..length - 1]),
        _ => format!("{language:04x}"),
    }
}

/// "keyboard: uk-UA (installed: en-US, uk-UA)".
pub fn describe(window: HWND) -> String {
    let installed = installed()
        .into_iter()
        .map(name)
        .collect::<Vec<_>>()
        .join(", ");

    match input_thread(window) {
        Some(thread) => format!(
            "keyboard: {} (installed: {installed})",
            name(of_thread(thread))
        ),
        None => format!(
            "keyboard: not told by this window (installed: {installed}); text typed into it is pasted, whatever its layout"
        ),
    }
}

/// `wanted`: "en", "en-US", "english"; answers its tag when the window took it.
pub fn set(window: HWND, wanted: &str) -> Result<String, String> {
    let wanted = wanted.trim().to_lowercase();
    let wanted = ALIASES
        .iter()
        .find(|(word, _)| *word == wanted)
        .map_or(wanted.as_str(), |(_, tag)| tag)
        .to_string();
    let layouts = installed();
    let found = layouts
        .iter()
        .copied()
        .find(|layout| name(*layout).to_lowercase() == wanted)
        .or_else(|| {
            layouts.iter().copied().find(|layout| {
                name(*layout)
                    .to_lowercase()
                    .split('-')
                    .next()
                    .is_some_and(|language| language == wanted)
            })
        })
        .ok_or_else(|| {
            format!(
                "no installed keyboard layout is \"{wanted}\"; installed: {}",
                layouts
                    .iter()
                    .map(|layout| name(*layout))
                    .collect::<Vec<_>>()
                    .join(", ")
            )
        })?;

    let Some(thread) = input_thread(window) else {
        return Err(format!(
            "this window does not tell its keyboard layout, so it cannot be switched to {} for sure; text typed into it is pasted, so its layout does not matter",
            name(found)
        ));
    };

    if switch(window, thread, found) {
        Ok(name(found))
    } else {
        Err(format!(
            "the window did not take the {} layout",
            name(found)
        ))
    }
}

/// True once its thread has it.
pub fn switch(window: HWND, thread: u32, layout: HKL) -> bool {
    if of_thread(thread) == layout {
        return true;
    }

    if ask(window, layout) && settled(thread, layout) {
        return true;
    }

    // A window that ignores the request (a console does) is switched the way a person would: Win+Space, once per
    // installed layout at most. It acts on the window in front.
    if unsafe { GetForegroundWindow() } != window {
        return false;
    }

    for _ in 0..installed().len() {
        if !press_switcher() {
            return false;
        }

        if settled(thread, layout) {
            return true;
        }
    }

    false
}

fn settled(thread: u32, layout: HKL) -> bool {
    for _ in 0..SWITCH_CHECKS {
        if of_thread(thread) == layout {
            return true;
        }

        std::thread::sleep(SWITCH_CHECK);
    }

    false
}

/// The system's next keyboard layout for the window in front.
fn press_switcher() -> bool {
    let key = |key: VIRTUAL_KEY, flags: KEYBD_EVENT_FLAGS| INPUT {
        r#type: INPUT_KEYBOARD,
        Anonymous: INPUT_0 {
            ki: KEYBDINPUT {
                wVk: key,
                wScan: 0,
                dwFlags: flags,
                time: 0,
                dwExtraInfo: 0,
            },
        },
    };
    let events = [
        key(VK_LWIN, KEYBD_EVENT_FLAGS(0)),
        key(VK_SPACE, KEYBD_EVENT_FLAGS(0)),
        key(VK_SPACE, KEYEVENTF_KEYUP),
        key(VK_LWIN, KEYEVENTF_KEYUP),
    ];

    unsafe { SendInput(&events, std::mem::size_of::<INPUT>() as i32) as usize == events.len() }
}

/// As the language bar does; false when the request could not be sent.
fn ask(window: HWND, layout: HKL) -> bool {
    unsafe {
        PostMessageW(
            Some(window),
            WM_INPUTLANGCHANGEREQUEST,
            WPARAM(0),
            LPARAM(layout.0 as isize),
        )
    }
    .is_ok()
}
