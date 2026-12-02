//! Needs Input Monitoring permission. A listening tap cannot hold keys back; one that answers too slowly is switched
//! off by the system and switched on again here.

use std::ffi::c_void;
use std::ptr::NonNull;
use std::sync::mpsc::Sender;
use std::sync::Mutex;

use objc2_core_foundation::{kCFRunLoopCommonModes, CFMachPort, CFRetained, CFRunLoop};
use objc2_core_graphics::{
    CGEvent, CGEventField, CGEventFlags, CGEventMask, CGEventSource, CGEventSourceStateID,
    CGEventTapLocation, CGEventTapOptions, CGEventTapPlacement, CGEventTapProxy, CGEventType,
    CGPreflightListenEventAccess, CGRequestListenEventAccess,
};

use super::{KeyEvent, KeyWatch};

mod names;

/// One tap at a time.
static HEARD: Mutex<Option<Sender<KeyEvent>>> = Mutex::new(None);

/// Switched on again when the system switches it off.
static TAP: Mutex<Option<Tap>> = Mutex::new(None);

/// Both are only stopped or switched on from another thread, which their API allows.
struct Shared<T>(CFRetained<T>);

// SAFETY: `CFRunLoopStop` and `CGEventTapEnable` may be called from any thread.
unsafe impl<T> Send for Shared<T> {}

type Tap = Shared<CFMachPort>;

#[derive(Default)]
pub struct EventTap {
    /// Stopping it ends the tap's thread.
    run_loop: Option<Shared<CFRunLoop>>,
}

impl KeyWatch for EventTap {
    fn start(&mut self, heard: Sender<KeyEvent>) -> Result<(), String> {
        self.stop();

        if !CGPreflightListenEventAccess() {
            // Asks once, in the system's own dialog; the tap starts on a later try.
            CGRequestListenEventAccess();
            return Err("keys cannot be heard: let Droppy monitor input in System Settings → Privacy & Security → Input Monitoring, then try again".into());
        }

        if let Ok(mut slot) = HEARD.lock() {
            *slot = Some(heard);
        }

        let (started, ready) = std::sync::mpsc::channel();

        std::thread::Builder::new()
            .name("droppy-keys".into())
            .spawn(move || listen(&started))
            .map_err(|error| error.to_string())?;

        let run_loop = ready
            .recv()
            .map_err(|_| "the key watch did not start".to_string())??;

        self.run_loop = Some(run_loop);

        Ok(())
    }

    fn stop(&mut self) {
        if let Some(run_loop) = self.run_loop.take() {
            run_loop.0.stop();
        }

        if let Ok(mut slot) = TAP.lock() {
            *slot = None;
        }

        if let Ok(mut slot) = HEARD.lock() {
            *slot = None;
        }
    }
}

/// The system calls the tap from this thread's run loop.
fn listen(started: &Sender<Result<Shared<CFRunLoop>, String>>) {
    let mask: CGEventMask = [
        CGEventType::KeyDown,
        CGEventType::KeyUp,
        CGEventType::FlagsChanged,
    ]
    .into_iter()
    .fold(0, |mask, kind| mask | (1 << kind.0));

    // SAFETY: `heard` matches the callback's signature and uses no user data.
    let tap = unsafe {
        CGEvent::tap_create(
            CGEventTapLocation::SessionEventTap,
            CGEventTapPlacement::HeadInsertEventTap,
            CGEventTapOptions::ListenOnly,
            mask,
            Some(heard),
            std::ptr::null_mut(),
        )
    };

    let Some(tap) = tap else {
        let _ = started.send(Err(
            "keys cannot be heard: the system gave no event tap (is Input Monitoring allowed?)"
                .into(),
        ));
        return;
    };

    let (Some(source), Some(run_loop)) = (
        CFMachPort::new_run_loop_source(None, Some(&tap), 0),
        CFRunLoop::current(),
    ) else {
        let _ = started.send(Err(
            "keys cannot be heard: the event tap has no run loop".into()
        ));
        return;
    };

    // SAFETY: a static the system defines.
    run_loop.add_source(Some(&source), unsafe { kCFRunLoopCommonModes });
    CGEvent::tap_enable(&tap, true);

    if let Ok(mut slot) = TAP.lock() {
        *slot = Some(Shared(tap.clone()));
    }

    let _ = started.send(Ok(Shared(run_loop)));

    CFRunLoop::run();

    CGEvent::tap_enable(&tap, false);
}

/// In the system's own key state (what a window will be told).
pub fn modifiers_held() -> bool {
    let held = CGEventSource::flags_state(CGEventSourceStateID::CombinedSessionState);

    held.intersects(
        CGEventFlags::MaskControl
            | CGEventFlags::MaskShift
            | CGEventFlags::MaskAlternate
            | CGEventFlags::MaskCommand,
    )
}

unsafe extern "C-unwind" fn heard(
    _proxy: CGEventTapProxy,
    kind: CGEventType,
    event: NonNull<CGEvent>,
    _user_info: *mut c_void,
) -> *mut CGEvent {
    if kind == CGEventType::TapDisabledByTimeout || kind == CGEventType::TapDisabledByUserInput {
        if let Ok(slot) = TAP.lock() {
            if let Some(tap) = slot.as_ref() {
                CGEvent::tap_enable(&tap.0, true);
            }
        }

        return event.as_ptr();
    }

    // SAFETY: the system hands the tap a live event for the length of the call.
    let key = unsafe { event.as_ref() };

    // A key some program posted (Droppy's own hands among them) carries that program's process.
    if CGEvent::integer_value_field(Some(key), CGEventField::EventSourceUnixProcessID) == 0 {
        let code =
            CGEvent::integer_value_field(Some(key), CGEventField::KeyboardEventKeycode) as u16;
        let presses: &[bool] = match kind {
            CGEventType::KeyDown => &[true],
            CGEventType::KeyUp => &[false],
            // Caps Lock tells one change of its lock per press, never its letting go: a whole press.
            _ if code == names::CAPS_LOCK => &[true, false],
            // A modifier tells only that the flags changed: whether its own bit is now set says which way.
            _ if names::modifier_bit(code)
                .is_some_and(|bit| CGEvent::flags(Some(key)).0 & bit != 0) =>
            {
                &[true]
            }
            _ => &[false],
        };

        if let Ok(slot) = HEARD.lock() {
            if let Some(heard) = slot.as_ref() {
                for &down in presses {
                    let _ = heard.send(KeyEvent {
                        code: names::of(code),
                        down,
                    });
                }
            }
        }
    }

    event.as_ptr()
}
