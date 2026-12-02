use std::time::Duration;

use objc2_app_kit::NSWorkspace;
use objc2_core_graphics::{CGEventSource, CGEventSourceStateID, CGEventType};

use super::UserInput;

/// `kCGAnyInputEventType`: every kind of input at once.
const ANY_INPUT: CGEventType = CGEventType(u32::MAX);

pub struct MacInput;

impl UserInput for MacInput {
    fn idle(&self) -> Option<Duration> {
        let seconds = CGEventSource::seconds_since_last_event_type(
            CGEventSourceStateID::CombinedSessionState,
            ANY_INPUT,
        );

        (seconds.is_finite() && seconds >= 0.0).then(|| Duration::from_secs_f64(seconds))
    }

    fn process_at(&self, point: (i32, i32)) -> Option<u32> {
        crate::desktop::macos::process_at(point)
    }

    fn front_process(&self) -> Option<u32> {
        let pid = NSWorkspace::sharedWorkspace()
            .frontmostApplication()?
            .processIdentifier();

        u32::try_from(pid).ok()
    }
}
