//! Password managers mark a concealed copy with the nspasteboard.org type, which clipboard tools leave alone.

use objc2_app_kit::NSPasteboard;

const CONCEALED: &str = "org.nspasteboard.ConcealedType";

pub fn concealed() -> bool {
    NSPasteboard::generalPasteboard()
        .types()
        .is_some_and(|types| types.iter().any(|kind| kind.to_string() == CONCEALED))
}
