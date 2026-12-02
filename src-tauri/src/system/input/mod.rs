//! A system that cannot tell one of these answers none, and that way of taking over is left unwatched.

use std::time::Duration;

#[cfg(target_os = "macos")]
mod macos;
#[cfg(not(any(windows, target_os = "macos")))]
mod unsupported;
#[cfg(windows)]
mod windows;

pub trait UserInput: Send {
    /// Droppy's own hands count too.
    fn idle(&self) -> Option<Duration>;

    /// The desktop's units.
    fn process_at(&self, point: (i32, i32)) -> Option<u32>;

    /// Keys go to it.
    fn front_process(&self) -> Option<u32>;
}

pub fn current() -> Box<dyn UserInput> {
    #[cfg(windows)]
    return Box::new(windows::WindowsInput);

    #[cfg(target_os = "macos")]
    return Box::new(macos::MacInput);

    #[cfg(not(any(windows, target_os = "macos")))]
    return Box::new(unsupported::Unsupported);
}
