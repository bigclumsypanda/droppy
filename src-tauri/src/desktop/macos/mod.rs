//! Everything is in points of the whole desktop, as the mouse and the screen pictures are. Needs Accessibility
//! (controls, mouse and keys) and Screen Recording (pictures, other programs' titles), each asked for once.

mod apps;
mod arrange;
mod ax;
mod cf;
mod layouts;
mod list;
mod ocr;
mod tree;
mod typing;

use objc2::MainThreadMarker;
use objc2_app_kit::{NSApplicationActivationOptions, NSRunningApplication, NSWorkspace};
use objc2_core_foundation::CFBoolean;
use objc2_core_graphics::{CGPreflightScreenCaptureAccess, CGRequestScreenCaptureAccess};

use super::programs::{Opening, Program};
use super::screens::Screen;
use super::{Acted, Action, Arrange, Bounds, Control, Platform, WindowInfo, Word};
use crate::overlay::panel;

/// In tries a little apart.
const FOCUS_TRIES: usize = 6;
/// Tries (tenths of a second) for a window on another desktop to slide in, and the slide's last moment.
const SPACE_TRIES: usize = 15;
const SPACE_SETTLE_MS: u64 = 250;

pub struct MacPlatform {
    tree: tree::Tree,
    asked_screen: bool,
}

/// Desktop points, Droppy's own windows left out; for the takeover watch (`system::input`).
pub(crate) fn process_at(point: (i32, i32)) -> Option<u32> {
    let handle = list::at(point)?;

    list::find(handle).and_then(|window| u32::try_from(window.pid).ok())
}

impl MacPlatform {
    pub fn new() -> Self {
        MacPlatform {
            tree: tree::Tree::new(),
            asked_screen: false,
        }
    }

    fn on_screen_soon(&self, handle: i64) -> Result<(), String> {
        for _ in 0..SPACE_TRIES {
            if list::is_on_screen(handle) {
                // The slide ends a moment after the window is counted on the screen.
                std::thread::sleep(std::time::Duration::from_millis(SPACE_SETTLE_MS));

                return Ok(());
            }

            std::thread::sleep(std::time::Duration::from_millis(100));
        }

        Ok(())
    }

    fn screen_access(&mut self) {
        if !self.asked_screen && !CGPreflightScreenCaptureAccess() {
            self.asked_screen = true;
            CGRequestScreenCaptureAccess();
        }
    }
}

impl Platform for MacPlatform {
    fn type_text(&mut self, text: &str) -> Option<Result<crate::desktop::typing::Typed, String>> {
        typing::type_text(text)
    }

    fn windows(&mut self) -> Result<Vec<WindowInfo>, String> {
        self.screen_access();

        let mut windows = list::windows();

        // Without Screen Recording the window server keeps titles back; the Accessibility API still tells them.
        if windows.iter().any(|window| window.title.is_empty()) && ax::trusted(false) {
            for window in windows.iter_mut().filter(|window| window.title.is_empty()) {
                if let Some(title) = list::find(window.handle)
                    .and_then(|listed| ax::window(listed.pid, &window.bounds, ""))
                    .and_then(|element| ax::attribute(&element, "AXTitle"))
                    .as_deref()
                    .and_then(cf::text)
                {
                    window.title = title;
                }
            }
        }

        Ok(windows)
    }

    fn focus(&mut self, handle: i64) -> Result<(), String> {
        let window = list::find(handle).ok_or("that window is gone; list the windows again")?;
        let program = NSRunningApplication::runningApplicationWithProcessIdentifier(window.pid)
            .ok_or("that window's program is gone")?;

        layouts::on_main(|| {
            if let Some(main) = MainThreadMarker::new() {
                panel::release_keyboard(main);
            }
        });

        let element = ax::window(window.pid, &window.bounds, &window.title);
        // Since macOS 14 a program in the background is refused when it asks another to come forward; through the
        // Accessibility API the program and its window are put forward as the user would.
        let application = ax::application(window.pid);

        if let Some(element) = element.as_ref() {
            let _ = ax::set(element, "AXMinimized", CFBoolean::new(false));
        }

        // A window the Accessibility API does not list (on another desktop or in full screen, for some programs) is picked
        // from the program's Window menu once the program is in front.
        let unlisted = !element
            .as_ref()
            .is_some_and(|element| ax::titled(element, &window.title));
        let mut picked = false;

        for _ in 0..FOCUS_TRIES {
            let _ = ax::set(&application, "AXFrontmost", CFBoolean::new(true));

            if unlisted && !picked {
                picked = ax::choose_from_menus(window.pid, &window.title);
            }

            if let Some(element) = element.as_ref() {
                let _ = ax::set(element, "AXMain", CFBoolean::new(true));
                let _ = ax::perform(element, "AXRaise");
            }

            program.activateWithOptions(NSApplicationActivationOptions::empty());
            std::thread::sleep(std::time::Duration::from_millis(60));

            let front = NSWorkspace::sharedWorkspace()
                .frontmostApplication()
                .map(|front| front.processIdentifier());

            if front == Some(window.pid) {
                return self.on_screen_soon(handle);
            }
        }

        Err(format!("{} did not come to the front", window.app))
    }

    fn popups(&mut self, owner: i64) -> Vec<Bounds> {
        list::popups(owner)
    }

    fn controls(&mut self, handle: i64) -> Result<Vec<Control>, String> {
        let window = list::find(handle).ok_or("that window is gone; list the windows again")?;
        let screen = screen_of(&window.bounds);

        self.tree
            .controls(window.pid, window.bounds, &window.title, screen)
    }

    fn act(&mut self, index: usize, action: Action, text: Option<&str>) -> Result<Acted, String> {
        self.tree.act(index, action, text)
    }

    fn read_text(
        &mut self,
        picture: &image::RgbaImage,
        origin: (i32, i32),
    ) -> Result<Vec<Word>, String> {
        ocr::read(picture, origin)
    }

    fn keyboard(&mut self, _handle: i64) -> Option<String> {
        Some(layouts::describe())
    }

    fn set_keyboard(&mut self, _handle: i64, wanted: &str) -> Result<String, String> {
        layouts::set(wanted)
    }

    fn in_front(&mut self, handle: i64) -> Option<bool> {
        let window = list::find(handle)?;

        // One of Droppy's panels with the keyboard: the program in front hears no key until it is given back.
        if layouts::on_main(|| MainThreadMarker::new().is_some_and(panel::holds_keyboard))
            .unwrap_or(false)
        {
            return Some(false);
        }

        let front = NSWorkspace::sharedWorkspace()
            .frontmostApplication()?
            .processIdentifier();

        Some(front == window.pid)
    }

    fn process_of(&mut self, handle: i64) -> Option<u32> {
        list::find(handle).and_then(|window| u32::try_from(window.pid).ok())
    }

    fn arrange(&mut self, handle: i64, how: Arrange) -> Result<(), String> {
        arrange::arrange(handle, how)
    }

    fn maximized(&mut self, handle: i64) -> Option<bool> {
        arrange::maximized(handle)
    }

    fn screens(&mut self) -> Vec<Screen> {
        arrange::screens()
    }

    fn programs(&mut self) -> Result<Vec<Program>, String> {
        apps::programs()
    }

    fn open(&mut self, what: &Opening) -> Result<Option<u32>, String> {
        apps::open(what)
    }

    fn receiver(&mut self, point: Option<(i32, i32)>) -> Option<i64> {
        match point {
            Some(point) => list::at(point),
            None => {
                let front = NSWorkspace::sharedWorkspace().frontmostApplication()?;

                list::front_of(front.processIdentifier())
            }
        }
    }
}

/// Most of the window, in points; the menu bar stands at its top.
fn screen_of(bounds: &Bounds) -> Bounds {
    let (x, y) = bounds.center();

    xcap::Monitor::from_point(x, y)
        .ok()
        .and_then(|monitor| {
            Some(Bounds {
                x: monitor.x().ok()?,
                y: monitor.y().ok()?,
                width: monitor.width().ok()? as i32,
                height: monitor.height().ok()? as i32,
            })
        })
        .unwrap_or(*bounds)
}
