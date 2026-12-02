//! A system whose input Droppy cannot tell yet: the takeover watch hears nothing.

use std::time::Duration;

use super::UserInput;

pub struct Unsupported;

impl UserInput for Unsupported {
    fn idle(&self) -> Option<Duration> {
        None
    }

    fn process_at(&self, _point: (i32, i32)) -> Option<u32> {
        None
    }

    fn front_process(&self) -> Option<u32> {
        None
    }
}
