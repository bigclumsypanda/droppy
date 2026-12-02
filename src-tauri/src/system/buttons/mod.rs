//! While a press lasts, Droppy's window keeps taking or letting through the mouse as it was (a drag of Droppy, or of
//! something else across it).

#[cfg(target_os = "macos")]
mod macos;
#[cfg(not(any(windows, target_os = "macos")))]
mod unsupported;
#[cfg(windows)]
mod windows;

pub trait Buttons: Send + Sync {
    fn any_down(&self) -> bool;
}

pub fn current() -> Box<dyn Buttons> {
    #[cfg(windows)]
    return Box::new(windows::WindowsButtons);

    #[cfg(target_os = "macos")]
    return Box::new(macos::MacButtons);

    #[cfg(not(any(windows, target_os = "macos")))]
    return Box::new(unsupported::Unsupported);
}
