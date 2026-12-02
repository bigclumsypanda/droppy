//! Raw input only watches and stands in no one's way: a low-level hook here kept PowerToys' Caps Lock → Win+Space
//! remap from happening while a Droppy window was in front. Raw input sees a key after such hooks, so a key another
//! program's hook swallows is not heard.
//!
//! Raw input has one target per process per kind of device: this takes the keyboards from tao's hidden window, so a
//! watch is stopped only once its thread has let them go, before the next one takes them.

use std::ffi::c_void;
use std::sync::mpsc::Sender;
use std::sync::{Mutex, Once};
use std::thread::JoinHandle;

use windows::core::w;
use windows::Win32::Foundation::{HINSTANCE, HWND, LPARAM, LRESULT, WPARAM};
use windows::Win32::System::LibraryLoader::GetModuleHandleW;
use windows::Win32::System::Threading::GetCurrentThreadId;
use windows::Win32::UI::Input::{
    GetRawInputData, RegisterRawInputDevices, HRAWINPUT, RAWINPUT, RAWINPUTDEVICE, RAWINPUTHEADER,
    RIDEV_INPUTSINK, RIDEV_REMOVE, RID_INPUT, RIM_TYPEKEYBOARD,
};
use windows::Win32::UI::WindowsAndMessaging::{
    CreateWindowExW, DefWindowProcW, DestroyWindow, DispatchMessageW, GetMessageW, PeekMessageW,
    PostThreadMessageW, RegisterClassW, HWND_MESSAGE, MSG, PM_NOREMOVE, RI_KEY_BREAK, RI_KEY_E0,
    WINDOW_EX_STYLE, WINDOW_STYLE, WM_INPUT, WM_QUIT, WNDCLASSW,
};

use super::{KeyEvent, KeyWatch};

mod names;

/// One watch at a time.
static HEARD: Mutex<Option<Sender<KeyEvent>>> = Mutex::new(None);
static CLASS: Once = Once::new();
const CLASS_NAME: windows::core::PCWSTR = w!("DroppyKeys");
/// Raw input's usage page and usage for keyboards.
const GENERIC_DESKTOP: u16 = 0x01;
const KEYBOARD: u16 = 0x06;

#[derive(Default)]
pub struct RawKeys {
    /// Its id, for the quit message that ends it.
    thread: Option<(u32, JoinHandle<()>)>,
}

impl KeyWatch for RawKeys {
    fn start(&mut self, heard: Sender<KeyEvent>) -> Result<(), String> {
        self.stop();

        if let Ok(mut slot) = HEARD.lock() {
            *slot = Some(heard);
        }

        let (started, ready) = std::sync::mpsc::channel();

        let handle = std::thread::Builder::new()
            .name("droppy-keys".into())
            .spawn(move || listen(&started))
            .map_err(|error| error.to_string())?;

        let thread = ready
            .recv()
            .map_err(|_| "the key watch did not start".to_string())??;

        self.thread = Some((thread, handle));

        Ok(())
    }

    fn stop(&mut self) {
        if let Some((thread, handle)) = self.thread.take() {
            let _ = unsafe { PostThreadMessageW(thread, WM_QUIT, WPARAM(0), LPARAM(0)) };
            // Its letting go of the keyboards would otherwise undo the next watch's taking them.
            let _ = handle.join();
        }

        if let Ok(mut slot) = HEARD.lock() {
            *slot = None;
        }
    }
}

/// A quit message ends its message loop.
fn listen(started: &Sender<Result<u32, String>>) {
    let mut message = MSG::default();

    // The thread's message queue exists before anyone can post the quit message to it.
    let _ = unsafe { PeekMessageW(&mut message, None, 0, 0, PM_NOREMOVE) };

    let window = match hidden_window().and_then(|window| watch_keyboards(window).map(|()| window)) {
        Ok(window) => window,
        Err(error) => {
            let _ = started.send(Err(format!("keys cannot be heard: {error}")));
            return;
        }
    };

    let _ = started.send(Ok(unsafe { GetCurrentThreadId() }));

    while unsafe { GetMessageW(&mut message, None, 0, 0) }.0 > 0 {
        if message.message == WM_INPUT {
            if let Some(event) = read(message.lParam) {
                tell(event);
            }
        }

        // The window's procedure lets Windows free the input's data.
        unsafe { DispatchMessageW(&message) };
    }

    let _ = unsafe {
        RegisterRawInputDevices(
            &[device(RIDEV_REMOVE, HWND::default())],
            size_of::<RAWINPUTDEVICE>() as u32,
        )
    };
    let _ = unsafe { DestroyWindow(window) };
}

fn hidden_window() -> Result<HWND, String> {
    let instance = unsafe { GetModuleHandleW(None) }.map_err(|error| error.to_string())?;
    let instance = HINSTANCE(instance.0);

    CLASS.call_once(|| {
        let class = WNDCLASSW {
            lpfnWndProc: Some(procedure),
            hInstance: instance,
            lpszClassName: CLASS_NAME,
            ..Default::default()
        };

        unsafe { RegisterClassW(&class) };
    });

    unsafe {
        CreateWindowExW(
            WINDOW_EX_STYLE::default(),
            CLASS_NAME,
            None,
            WINDOW_STYLE::default(),
            0,
            0,
            0,
            0,
            Some(HWND_MESSAGE),
            None,
            Some(instance),
            None,
        )
    }
    .map_err(|error| error.to_string())
}

/// Also while another program is in front.
fn watch_keyboards(window: HWND) -> Result<(), String> {
    unsafe {
        RegisterRawInputDevices(
            &[device(RIDEV_INPUTSINK, window)],
            size_of::<RAWINPUTDEVICE>() as u32,
        )
    }
    .map_err(|error| error.to_string())
}

fn device(flags: windows::Win32::UI::Input::RAWINPUTDEVICE_FLAGS, window: HWND) -> RAWINPUTDEVICE {
    RAWINPUTDEVICE {
        usUsagePage: GENERIC_DESKTOP,
        usUsage: KEYBOARD,
        dwFlags: flags,
        hwndTarget: window,
    }
}

unsafe extern "system" fn procedure(
    window: HWND,
    message: u32,
    wparam: WPARAM,
    lparam: LPARAM,
) -> LRESULT {
    unsafe { DefWindowProcW(window, message, wparam, lparam) }
}

/// `None` for another device and for keys a program typed (they come from no device).
fn read(lparam: LPARAM) -> Option<KeyEvent> {
    let mut input = RAWINPUT::default();
    let mut size = size_of::<RAWINPUT>() as u32;

    let read = unsafe {
        GetRawInputData(
            HRAWINPUT(lparam.0 as *mut c_void),
            RID_INPUT,
            Some((&raw mut input).cast()),
            &mut size,
            size_of::<RAWINPUTHEADER>() as u32,
        )
    };

    if read == u32::MAX
        || input.header.dwType != RIM_TYPEKEYBOARD.0
        || input.header.hDevice.is_invalid()
    {
        return None;
    }

    // The header said a keyboard: the data is a keyboard's.
    let keyboard = unsafe { input.data.keyboard };
    let key = names::sided(
        keyboard.VKey,
        keyboard.MakeCode,
        keyboard.Flags & RI_KEY_E0 as u16 != 0,
    );

    Some(KeyEvent {
        code: names::of(key),
        down: keyboard.Flags & RI_KEY_BREAK as u16 == 0,
    })
}

fn tell(event: KeyEvent) {
    if let Ok(slot) = HEARD.lock() {
        if let Some(heard) = slot.as_ref() {
            let _ = heard.send(event);
        }
    }
}

/// In the system's own key state (what a window will be told).
pub fn modifiers_held() -> bool {
    use windows::Win32::UI::Input::KeyboardAndMouse::{
        GetAsyncKeyState, VK_CONTROL, VK_LWIN, VK_MENU, VK_RWIN, VK_SHIFT,
    };

    [VK_CONTROL, VK_SHIFT, VK_MENU, VK_LWIN, VK_RWIN]
        .into_iter()
        // The high bit: held now.
        .any(|key| unsafe { GetAsyncKeyState(i32::from(key.0)) } < 0)
}
