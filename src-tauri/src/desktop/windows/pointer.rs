//! An absolute move is a point on a 0..65535 grid; normalized against the main screen alone (as a plain absolute move
//! is), a point on another screen above or left of it, or of another scale, lands elsewhere. The grid here is the
//! virtual desktop's, so every screen is reached where it is.

use windows::Win32::UI::Input::KeyboardAndMouse::{
    SendInput, INPUT, INPUT_0, INPUT_MOUSE, MOUSEEVENTF_ABSOLUTE, MOUSEEVENTF_MOVE,
    MOUSEEVENTF_VIRTUALDESK, MOUSEINPUT,
};
use windows::Win32::UI::WindowsAndMessaging::{
    GetSystemMetrics, SM_CXVIRTUALSCREEN, SM_CYVIRTUALSCREEN, SM_XVIRTUALSCREEN, SM_YVIRTUALSCREEN,
};

/// Physical pixels of the desktop, as a mouse move programs see.
pub fn move_to(point: (i32, i32)) -> Result<(), String> {
    let (left, top, width, height) = unsafe {
        (
            GetSystemMetrics(SM_XVIRTUALSCREEN),
            GetSystemMetrics(SM_YVIRTUALSCREEN),
            GetSystemMetrics(SM_CXVIRTUALSCREEN),
            GetSystemMetrics(SM_CYVIRTUALSCREEN),
        )
    };
    let (dx, dy) = grid(point, (left, top, width, height));
    let input = INPUT {
        r#type: INPUT_MOUSE,
        Anonymous: INPUT_0 {
            mi: MOUSEINPUT {
                dx,
                dy,
                mouseData: 0,
                dwFlags: MOUSEEVENTF_MOVE | MOUSEEVENTF_ABSOLUTE | MOUSEEVENTF_VIRTUALDESK,
                time: 0,
                dwExtraInfo: 0,
            },
        },
    };

    let sent = unsafe { SendInput(&[input], std::mem::size_of::<INPUT>() as i32) };

    if sent == 1 {
        Ok(())
    } else {
        Err("the pointer could not be moved (another program may block input)".into())
    }
}

/// Rounded to the nearest pixel.
fn grid(point: (i32, i32), (left, top, width, height): (i32, i32, i32, i32)) -> (i32, i32) {
    let span = |offset: i32, size: i32| -> i32 {
        let size = i64::from(size.max(2) - 1);
        let offset = i64::from(offset).clamp(0, size);

        ((offset * 65535 + size / 2) / size) as i32
    };

    (span(point.0 - left, width), span(point.1 - top, height))
}

#[cfg(test)]
mod tests {
    use super::grid;

    #[test]
    fn reaches_every_screen_of_the_desktop_on_its_grid() {
        // A main screen of 1920 with another of 1920 left of it: the desktop runs from -1920 to 1919.
        let desktop = (-1920, 0, 3840, 1080);

        assert_eq!(grid((-1920, 0), desktop), (0, 0));
        assert_eq!(grid((1919, 1079), desktop), (65535, 65535));
        assert_eq!(grid((0, 0), desktop).0, 32776);
    }
}
