//! With its windows hidden, macOS puts the app in App Nap: hearing a minute of sound took five minutes instead of
//! seven seconds. The work is the user's, so the system is told so for its length. Elsewhere there is nothing to tell.

/// Dropping it lets the system nap the app again.
pub struct Awake {
    #[cfg(target_os = "macos")]
    activity:
        objc2::rc::Retained<objc2::runtime::ProtocolObject<dyn objc2_foundation::NSObjectProtocol>>,
}

// SAFETY: NSProcessInfo is thread-safe; the activity token is only handed back to it, from whichever thread drops it.
#[cfg(target_os = "macos")]
unsafe impl Send for Awake {}

impl Awake {
    pub fn begin(reason: &str) -> Self {
        #[cfg(target_os = "macos")]
        {
            use objc2_foundation::{NSActivityOptions, NSProcessInfo, NSString};

            let activity = NSProcessInfo::processInfo().beginActivityWithOptions_reason(
                NSActivityOptions::UserInitiatedAllowingIdleSystemSleep,
                &NSString::from_str(reason),
            );

            Self { activity }
        }

        #[cfg(not(target_os = "macos"))]
        {
            let _ = reason;

            Self {}
        }
    }
}

#[cfg(target_os = "macos")]
impl Drop for Awake {
    fn drop(&mut self) {
        // SAFETY: the activity `begin` started, ended once.
        unsafe { objc2_foundation::NSProcessInfo::processInfo().endActivity(&self.activity) };
    }
}
