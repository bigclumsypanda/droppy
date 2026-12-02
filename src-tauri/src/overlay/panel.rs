//! A non-activating panel (as Spotlight is) shows over full-screen programs and takes the keyboard without bringing
//! its app forward; Droppy's windows only change class (a panel adds no fields of its own). What stays still through
//! a Space swipe stands on a Space of its own above the others (`Floor`, through window-server calls looked up at
//! run time; where the system has none, Droppy only slides).

use std::ffi::{c_void, CStr};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::OnceLock;

use objc2::runtime::{AnyClass, AnyObject, Bool, ClassBuilder, Sel};
use objc2::{msg_send, sel, ClassType, MainThreadMarker};
use objc2_app_kit::{
    NSApplication, NSEventType, NSPanel, NSStatusWindowLevel, NSWindow, NSWindowCollectionBehavior,
    NSWindowStyleMask,
};
use objc2_core_foundation::{CFArray, CFNumber, CFRetained};

/// Above every desktop and full-screen program.
const FLOOR_LEVEL: i32 = 100;

/// Kept as the window kept it (the glow does not take the keyboard).
const FOCUSABLE: &CStr = c"focusable";

/// A shown panel becomes key and took every key typed after it showed, so it takes the keyboard only when asked
/// (`take_keyboard`) or clicked.
static ASKED: AtomicBool = AtomicBool::new(false);

/// Main thread only.
pub fn float_everywhere(window: &NSWindow) {
    if become_panel(window) {
        // SAFETY: the window's class is a panel's now.
        let panel = unsafe { &*(window as *const NSWindow).cast::<NSPanel>() };

        window.setStyleMask(window.styleMask() | NSWindowStyleMask::NonactivatingPanel);
        panel.setFloatingPanel(true);
        // A panel hides when its app is not in front: Droppy's never are.
        window.setHidesOnDeactivate(false);
    }

    window.setLevel(NSStatusWindowLevel);
    window.setCollectionBehavior(
        NSWindowCollectionBehavior::CanJoinAllSpaces
            | NSWindowCollectionBehavior::FullScreenAuxiliary
            | NSWindowCollectionBehavior::Stationary
            | NSWindowCollectionBehavior::IgnoresCycle,
    );
}

/// WebKit stops drawing a page it takes for covered, and a see-through window then shows nothing (Droppy blinked out
/// during Space swipes). Main thread only.
pub fn keep_drawing(webview: *mut c_void) {
    // SAFETY: the webview Tauri hands over, alive for the call.
    let Some(view) = (unsafe { webview.cast::<AnyObject>().as_ref() }) else {
        return;
    };
    let switch = sel!(_setWindowOcclusionDetectionEnabled:);
    // SAFETY: an ordinary question every object answers.
    let has: bool = unsafe { msg_send![view, respondsToSelector: switch] };

    if has {
        // SAFETY: the method takes one BOOL, as asked just above.
        let _: () = unsafe { msg_send![view, _setWindowOcclusionDetectionEnabled: false] };
    }
}

/// Called whenever the window is shown: hiding takes it off its Spaces. Main thread only.
pub fn stay_through_swipes(window: &NSWindow) {
    let Some(floor) = Floor::get() else {
        return;
    };
    let number = window.windowNumber();

    if number > 0 {
        floor.hold(number as i64);
    }
}

/// Made once for the app's run.
struct Floor {
    connection: i32,
    space: u64,
    add: AddWindows,
}

type Connection = unsafe extern "C" fn() -> i32;
type SpaceCreate = unsafe extern "C" fn(i32, isize, *const c_void) -> u64;
type SpaceLevel = unsafe extern "C" fn(i32, u64, i32) -> i32;
type ShowSpaces = unsafe extern "C" fn(i32, *const c_void) -> i32;
type AddWindows = unsafe extern "C" fn(i32, *const c_void, *const c_void) -> i32;

impl Floor {
    fn get() -> Option<&'static Floor> {
        static FLOOR: OnceLock<Option<Floor>> = OnceLock::new();

        FLOOR.get_or_init(Floor::make).as_ref()
    }

    fn make() -> Option<Floor> {
        // SAFETY: each call is looked up by its name and given the signature the window server has had for it.
        unsafe {
            let connection: Connection = std::mem::transmute(found(c"CGSMainConnectionID")?);
            let create: SpaceCreate = std::mem::transmute(found(c"CGSSpaceCreate")?);
            let level: SpaceLevel = std::mem::transmute(found(c"CGSSpaceSetAbsoluteLevel")?);
            let show: ShowSpaces = std::mem::transmute(found(c"CGSShowSpaces")?);
            let add: AddWindows = std::mem::transmute(found(c"CGSAddWindowsToSpaces")?);
            let connection = connection();
            let space = create(connection, 1, std::ptr::null());

            if space == 0 {
                log::warn!("overlay: the window server made no Space for Droppy");
                return None;
            }

            level(connection, space, FLOOR_LEVEL);
            show(
                connection,
                CFRetained::as_ptr(&numbers(&[space as i64]))
                    .as_ptr()
                    .cast(),
            );

            Some(Floor {
                connection,
                space,
                add,
            })
        }
    }

    fn hold(&self, window: i64) {
        let windows = numbers(&[window]);
        let spaces = numbers(&[self.space as i64]);

        // SAFETY: two arrays of numbers, as the call takes them.
        unsafe {
            (self.add)(
                self.connection,
                CFRetained::as_ptr(&windows).as_ptr().cast(),
                CFRetained::as_ptr(&spaces).as_ptr().cast(),
            );
        }
    }
}

fn numbers(values: &[i64]) -> CFRetained<CFArray<CFNumber>> {
    let numbers: Vec<CFRetained<CFNumber>> = values
        .iter()
        .map(|value| CFNumber::new_i64(*value))
        .collect();

    CFArray::from_retained_objects(&numbers)
}

fn found(name: &CStr) -> Option<*mut c_void> {
    // SAFETY: a lookup in what the process already loaded (AppKit loads the window server's library).
    let symbol = unsafe { libc::dlsym(libc::RTLD_DEFAULT, name.as_ptr()) };

    (!symbol.is_null()).then_some(symbol)
}

/// Main thread only.
pub fn take_keyboard(window: &NSWindow) {
    ASKED.store(true, Ordering::Relaxed);
    window.makeKeyAndOrderFront(None);
    ASKED.store(false, Ordering::Relaxed);
}

/// The program in front then hears no key. Main thread only.
pub fn holds_keyboard(main: MainThreadMarker) -> bool {
    key_panel(main).is_some()
}

/// Main thread only.
pub fn release_keyboard(main: MainThreadMarker) {
    if let Some(panel) = key_panel(main) {
        panel.resignKeyWindow();
    }
}

fn key_panel(main: MainThreadMarker) -> Option<objc2::rc::Retained<NSWindow>> {
    let panel = panel_class()?;
    let window = NSApplication::sharedApplication(main).keyWindow()?;
    let object: &AnyObject = window.as_ref();

    (object.class() == panel).then_some(window)
}

/// Whether it has one now.
fn become_panel(window: &NSWindow) -> bool {
    let Some(panel) = panel_class() else {
        return false;
    };
    let object: &AnyObject = window.as_ref();
    let current = object.class();

    if current == panel {
        return true;
    }

    // The window's memory stays as it is: a panel class must fit in it field for field.
    if NSPanel::class().instance_size() != NSWindow::class().instance_size()
        || panel.instance_size() > current.instance_size()
    {
        log::warn!("overlay: a panel does not fit the window; it stays on its own desktop");
        return false;
    }

    let base = (object as *const AnyObject).cast::<u8>();
    // SAFETY: a field of the window's own class, read where that class keeps it.
    let focusable = current
        .instance_variable(FOCUSABLE)
        .is_none_or(|field| unsafe { *base.offset(field.offset()) } != 0);

    // SAFETY: the panel class is a window's subclass that fits the window's memory (checked above).
    unsafe { AnyObject::set_class(object, panel) };

    if let Some(field) = panel.instance_variable(FOCUSABLE) {
        // SAFETY: the field the panel class declares, of its declared type.
        unsafe { *field.load_ptr::<Bool>(object) = Bool::new(focusable) };
    }

    true
}

/// The panel class, made once: a panel that takes the keyboard as its window would, and is never a main window.
fn panel_class() -> Option<&'static AnyClass> {
    static CLASS: OnceLock<Option<&'static AnyClass>> = OnceLock::new();

    *CLASS.get_or_init(|| {
        let mut builder = ClassBuilder::new(c"DroppyPanel", NSPanel::class())?;

        builder.add_ivar::<Bool>(FOCUSABLE);
        // SAFETY: the methods have the signatures AppKit calls them with.
        unsafe {
            builder.add_method(
                sel!(canBecomeKeyWindow),
                can_become_key as extern "C-unwind" fn(_, _) -> _,
            );
            builder.add_method(
                sel!(canBecomeMainWindow),
                never as extern "C-unwind" fn(_, _) -> _,
            );
        }

        Some(builder.register())
    })
}

extern "C-unwind" fn can_become_key(this: &AnyObject, _: Sel) -> Bool {
    let focusable = this
        .class()
        .instance_variable(FOCUSABLE)
        // SAFETY: the field the panel class declares, of its declared type.
        .is_none_or(|field| unsafe { *field.load::<Bool>(this) }.as_bool());

    Bool::new(focusable && (ASKED.load(Ordering::Relaxed) || clicked()))
}

/// Whether AppKit is handling a click (a panel is clicked to type into it, as a window is).
fn clicked() -> bool {
    let Some(main) = MainThreadMarker::new() else {
        return false;
    };

    NSApplication::sharedApplication(main)
        .currentEvent()
        .is_some_and(|event| {
            matches!(
                event.r#type(),
                NSEventType::LeftMouseDown | NSEventType::RightMouseDown
            )
        })
}

extern "C-unwind" fn never(_: &AnyObject, _: Sel) -> Bool {
    Bool::NO
}
