mod apps;
mod arrange;
mod layouts;
mod list;
mod ocr;
mod pointer;
mod rights;
mod tree;
mod typing;

use super::programs::{Opening, Program};
use super::screens::Screen;
use super::{typing::Typed, Acted, Action, Arrange, Bounds, Control, Platform, WindowInfo, Word};

pub struct WindowsPlatform {
    tree: tree::Tree,
}

impl WindowsPlatform {
    pub fn new() -> Self {
        WindowsPlatform {
            tree: tree::Tree::new(),
        }
    }
}

impl Platform for WindowsPlatform {
    fn windows(&mut self) -> Result<Vec<WindowInfo>, String> {
        list::windows()
    }

    fn move_pointer(&mut self, point: (i32, i32)) -> Option<Result<(), String>> {
        Some(pointer::move_to(point))
    }

    fn focus(&mut self, handle: i64) -> Result<(), String> {
        list::focus(list::hwnd(handle))
    }

    fn popups(&mut self, owner: i64) -> Vec<Bounds> {
        list::popups(owner)
    }

    fn controls(&mut self, handle: i64) -> Result<Vec<Control>, String> {
        let window = list::hwnd(handle);

        self.tree.controls(window, list::frame(window))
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

    fn type_text(&mut self, text: &str) -> Option<Result<Typed, String>> {
        Some(typing::type_text(text))
    }

    fn tells_layout(&mut self) -> bool {
        layouts::input_thread(list::foreground()).is_some()
    }

    fn keyboard(&mut self, handle: i64) -> Option<String> {
        Some(layouts::describe(list::hwnd(handle)))
    }

    fn set_keyboard(&mut self, handle: i64, wanted: &str) -> Result<String, String> {
        layouts::set(list::hwnd(handle), wanted)
    }

    fn above_us(&mut self, handle: i64) -> bool {
        rights::above_us(list::hwnd(handle))
    }

    fn dpi(&mut self, handle: i64) -> Option<u32> {
        // SAFETY: a plain query on a window handle; a stale handle answers 0.
        let dpi = unsafe { windows::Win32::UI::HiDpi::GetDpiForWindow(list::hwnd(handle)) };

        (dpi > 0).then_some(dpi)
    }

    fn arrange(&mut self, handle: i64, how: Arrange) -> Result<(), String> {
        arrange::arrange(list::hwnd(handle), how)
    }

    fn maximized(&mut self, handle: i64) -> Option<bool> {
        Some(arrange::maximized(list::hwnd(handle)))
    }

    fn screens(&mut self) -> Vec<Screen> {
        arrange::screens()
    }

    fn process_of(&mut self, handle: i64) -> Option<u32> {
        arrange::process_of(list::hwnd(handle))
    }

    fn programs(&mut self) -> Result<Vec<Program>, String> {
        apps::programs()
    }

    fn open(&mut self, what: &Opening) -> Result<Option<u32>, String> {
        apps::open(what)
    }

    fn receiver(&mut self, point: Option<(i32, i32)>) -> Option<i64> {
        let window = match point {
            Some(point) => rights::window_at(point)?,
            None => list::foreground(),
        };

        (!window.is_invalid()).then_some(window.0 as isize as i64)
    }
}
