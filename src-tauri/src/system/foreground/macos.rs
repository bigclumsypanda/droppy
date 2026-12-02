//! macOS gives the front to a program, not a window. The launcher is a non-activating panel: it takes the keyboard
//! while the user's program stays in front; that program is remembered by its process and given the front back.

use objc2_app_kit::{
    NSApplication, NSApplicationActivationOptions, NSRunningApplication, NSWindow, NSWorkspace,
};
use std::time::Duration;

use tauri::WebviewWindow;

use super::Foreground;

/// This many looks a tick apart before opening a menu.
const FRONT_TRIES: u32 = 25;
const FRONT_TICK_MS: u64 = 16;

pub struct MacForeground;

impl Foreground for MacForeground {
    fn remember(&self) -> Option<isize> {
        let front = NSWorkspace::sharedWorkspace().frontmostApplication()?;
        let pid = front.processIdentifier();

        (pid > 0 && pid != std::process::id() as i32).then_some(pid as isize)
    }

    fn take(&self, window: &WebviewWindow) {
        let shown = window.clone();

        // Droppy's own windows are panels (`overlay::panel`): one takes the keyboard without bringing the app forward,
        // which would switch the user to the desktop of Droppy's main window. AppKit is used on the main thread only.
        let _ = window.run_on_main_thread(move || {
            let Ok(pointer) = shown.ns_window() else {
                return;
            };

            if !pointer.is_null() {
                // SAFETY: the window lives as long as `shown`, which this closure holds.
                crate::overlay::panel::take_keyboard(unsafe { &*pointer.cast::<NSWindow>() });
            }
        });
    }

    /// macOS opens a menu only for the program in front, silently otherwise: Droppy comes forward with its panel as the
    /// key window (on every desktop). Called on the main thread right after the click, so the system lets it come
    /// forward a moment later.
    fn ready_for_menu(&self, window: &WebviewWindow) -> bool {
        let Ok(pointer) = window.ns_window() else {
            return false;
        };

        if pointer.is_null() {
            return false;
        }

        // SAFETY: the window lives as long as `window`, borrowed for this call.
        crate::overlay::panel::take_keyboard(unsafe { &*pointer.cast::<NSWindow>() });

        let Some(main_thread) = objc2::MainThreadMarker::new() else {
            return false;
        };

        NSApplication::sharedApplication(main_thread).activate();

        true
    }

    fn wait_for_front(&self) {
        let own = NSRunningApplication::currentApplication();

        for _ in 0..FRONT_TRIES {
            if own.isActive() {
                return;
            }

            std::thread::sleep(Duration::from_millis(FRONT_TICK_MS));
        }
    }

    fn give_back(&self, window: isize) {
        let Ok(pid) = i32::try_from(window) else {
            return;
        };

        if let Some(program) = NSRunningApplication::runningApplicationWithProcessIdentifier(pid) {
            if !program.isTerminated() {
                program.activateWithOptions(NSApplicationActivationOptions::empty());
            }
        }
    }
}
