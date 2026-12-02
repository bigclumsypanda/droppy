//! Privacy & Security. The microphone's question can be asked until the user answered it; the screen, Accessibility and
//! Input Monitoring only tell whether they are on, and their question shows once in the app's life, so asking also
//! opens their page in System Settings.

use std::process::Command;
use std::sync::atomic::{AtomicBool, Ordering};

use block2::RcBlock;
use objc2::runtime::Bool;
use objc2_av_foundation::{AVAuthorizationStatus, AVCaptureDevice, AVMediaTypeAudio};
use objc2_core_foundation::{CFBoolean, CFDictionary, CFString};
use objc2_core_graphics::{
    CGPreflightListenEventAccess, CGPreflightScreenCaptureAccess, CGRequestListenEventAccess,
    CGRequestScreenCaptureAccess,
};

use super::{Access, AccessState, Grant, Permissions};

const ALL: [Access; 4] = [
    Access::Microphone,
    Access::ScreenRecording,
    Access::Accessibility,
    Access::InputMonitoring,
];

/// The system lists the app on a page only once it asked; asked again, the dialog would come back over the page.
static REGISTERED: [AtomicBool; 4] = [const { AtomicBool::new(false) }; 4];

pub struct PrivacySettings;

impl Permissions for PrivacySettings {
    fn list(&self) -> Vec<AccessState> {
        ALL.into_iter()
            .map(|access| AccessState {
                access,
                grant: grant(access),
            })
            .collect()
    }

    fn ask(&self, access: Access) -> Result<(), String> {
        if access == Access::Microphone && microphone() == AVAuthorizationStatus::NotDetermined {
            request_microphone();

            return Ok(());
        }

        if !REGISTERED[index(access)].swap(true, Ordering::Relaxed) {
            register(access);
        }

        open_page(access)
    }
}

fn grant(access: Access) -> Grant {
    let on = match access {
        Access::Microphone => {
            return match microphone() {
                AVAuthorizationStatus::Authorized => Grant::Granted,
                AVAuthorizationStatus::NotDetermined => Grant::NotAsked,
                _ => Grant::Missing,
            };
        }
        Access::ScreenRecording => CGPreflightScreenCaptureAccess(),
        Access::Accessibility => accessibility(false),
        Access::InputMonitoring => CGPreflightListenEventAccess(),
    };

    if on {
        Grant::Granted
    } else {
        Grant::Missing
    }
}

fn index(access: Access) -> usize {
    ALL.iter()
        .position(|candidate| *candidate == access)
        .unwrap_or(0)
}

fn register(access: Access) {
    match access {
        Access::Microphone => {}
        Access::ScreenRecording => {
            CGRequestScreenCaptureAccess();
        }
        Access::Accessibility => {
            accessibility(true);
        }
        Access::InputMonitoring => {
            CGRequestListenEventAccess();
        }
    }
}

fn microphone() -> AVAuthorizationStatus {
    // SAFETY: a static the system defines; audio is one of the two media types this call takes.
    match unsafe { AVMediaTypeAudio } {
        Some(audio) => unsafe { AVCaptureDevice::authorizationStatusForMediaType(audio) },
        None => AVAuthorizationStatus::Denied,
    }
}

fn request_microphone() {
    // The answer is read again by the next `list`.
    let answered = RcBlock::new(|_granted: Bool| {});

    // SAFETY: as in `microphone`; the block lives as long as the system keeps it.
    if let Some(audio) = unsafe { AVMediaTypeAudio } {
        unsafe { AVCaptureDevice::requestAccessForMediaType_completionHandler(audio, &answered) };
    }
}

/// `prompt` shows the system's own dialog, which also lists the app on the page.
fn accessibility(prompt: bool) -> bool {
    use objc2_application_services::{kAXTrustedCheckOptionPrompt, AXIsProcessTrustedWithOptions};

    // SAFETY: a static the system defines.
    let key: &CFString = unsafe { kAXTrustedCheckOptionPrompt };
    let options =
        CFDictionary::<CFString, CFBoolean>::from_slices(&[key], &[CFBoolean::new(prompt)]);

    // SAFETY: the options dictionary is the documented one.
    unsafe { AXIsProcessTrustedWithOptions(Some(options.as_opaque())) }
}

fn open_page(access: Access) -> Result<(), String> {
    let anchor = match access {
        Access::Microphone => "Privacy_Microphone",
        Access::ScreenRecording => "Privacy_ScreenCapture",
        Access::Accessibility => "Privacy_Accessibility",
        Access::InputMonitoring => "Privacy_ListenEvent",
    };
    let url = format!("x-apple.systempreferences:com.apple.preference.security?{anchor}");

    Command::new("/usr/bin/open")
        .arg(url)
        .spawn()
        .map(drop)
        .map_err(|error| format!("System Settings did not open: {error}"))
}
