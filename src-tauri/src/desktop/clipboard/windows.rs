//! Password managers put a format beside a concealed copy that tells clipboard tools and history to leave it alone.

use windows::core::w;
use windows::Win32::System::DataExchange::{IsClipboardFormatAvailable, RegisterClipboardFormatW};

pub fn concealed() -> bool {
    [
        w!("ExcludeClipboardContentFromMonitorProcessing"),
        w!("Clipboard Viewer Ignore"),
    ]
    .into_iter()
    .any(|name| {
        // SAFETY: plain queries; a format nobody registered yet gets a number no clipboard holds.
        let format = unsafe { RegisterClipboardFormatW(name) };

        format != 0 && unsafe { IsClipboardFormatAvailable(format) }.is_ok()
    })
}
