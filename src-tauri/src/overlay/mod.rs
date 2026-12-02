//! `droppy`: the floating companion, a small transparent window on top. `glow`: a click-through window over the
//! screen the agent works on. Both show in screenshots and recordings unless `DroppySettings::recorded` is off (then
//! they are left out of every capture, the agent's pictures too); never hidden for a moment, which would blink on a
//! recording. Only once the agent takes the mouse or the keys (`hands`) does the glow light and Esc stop it.

mod clutter;
pub mod drag;
mod handoff;
mod hit;
mod marks;
mod mover;
#[cfg(target_os = "macos")]
pub(crate) mod panel;
mod placement;
mod room;
mod screens;
mod standing;
#[cfg(any(target_os = "windows", target_os = "macos"))]
pub mod takeover;
mod window_style;

pub(crate) use clutter::Clutter;
pub use handoff::{set_spot as set_companion_spot, Spot as CompanionSpot};
pub use hit::{set_shapes as set_droppy_shapes, Shape as DroppyShape};
pub use marks::{draw as draw_marks, highlight};
pub(crate) use placement::Rect;
pub use room::make_room;
pub use screens::reset as reset_droppy;
pub use standing::{
    configure, droppy_settings, heading, pass_clicks, set_pinned, set_size, settled,
};
use window_style::out_of_capture;
pub(crate) use window_style::{after_show, glow_size, hide_from_capture, without_frame};

use screens::{keep_on_screen, park_droppy};
use standing::{forget_plan, slide_home};

use std::sync::atomic::{AtomicBool, AtomicU16, AtomicU64, AtomicU8, Ordering};
use std::sync::Mutex;
use std::time::{Duration, Instant};

use serde::{Deserialize, Serialize};
use tauri::utils::config::BackgroundThrottlingPolicy;
use tauri::{
    AppHandle, Emitter, Manager, PhysicalPosition, WebviewUrl, WebviewWindowBuilder, WindowEvent,
};

pub const DROPPY: &str = "droppy";
pub const GLOW: &str = "glow";
const MAIN: &str = "main";

/// Room for captions above its head and the name tag under it; around Droppy clicks pass through (`hit`), so the room
/// costs nothing.
const DROPPY_SIZE: (f64, f64) = (300.0, 290.0);
pub const SIZES: [(u16, &str); 4] = [
    (75, "Small"),
    (100, "Normal"),
    (130, "Large"),
    (160, "Extra large"),
];
/// Outside a screen's picture (another program over it), the clutter guessed under Droppy.
const UNSEEN_CLUTTER: f64 = 0.3;
/// A hand's move has a point every few milliseconds.
const GLOW_EVERY: Duration = Duration::from_millis(120);
const HIGHLIGHT_LINGER_MS: u64 = 3600;
/// Droppy's page empties itself this long before its window hides.
const HIDE_AFTER_MS: u64 = 140;
/// An Esc the agent itself pressed this recently is not the user stopping it.
const OWN_ESCAPE: Duration = Duration::from_millis(400);
/// So its eyes follow the pointer over other programs.
const POINTER_EVERY: Duration = Duration::from_millis(33);
/// Only to notice it was shown.
const POINTER_IDLE: Duration = Duration::from_millis(250);

/// So its end can put it back.
#[derive(Clone, Copy)]
struct Session {
    main_was_front: bool,
    droppy_was_shown: bool,
    /// What it showed stays in view: Droppy does not come back over it.
    pointed: bool,
    /// They stay in view after the turn while the user looks (`marks`).
    marked: bool,
    /// It goes back there when the work is done.
    droppy_at: Option<PhysicalPosition<i32>>,
    hands: bool,
}

#[derive(Debug, Clone, Copy, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum Hold {
    Observer,
    Answer,
}

impl Hold {
    fn bit(self) -> u8 {
        match self {
            Self::Observer => 1,
            Self::Answer => 2,
        }
    }
}

/// Physical pixels.
#[derive(Default)]
struct Plan {
    target: Option<Rect>,
    from: (i32, i32),
    popups: Vec<Rect>,
    clutter: Option<Clutter>,
    side: Option<i32>,
}

#[derive(Debug, Clone, Copy, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DroppySettings {
    pub pinned: bool,
    /// Percent of the normal one (`SIZES`).
    pub size: u16,
    /// The agent's own pictures too.
    #[serde(default = "shown_to_captures")]
    pub recorded: bool,
}

fn shown_to_captures() -> bool {
    true
}

#[derive(Default)]
pub struct Overlay {
    floating: AtomicBool,
    pinned: AtomicBool,
    /// Percent of the normal one; 0 (normal) until the main window says.
    size: AtomicU16,
    unrecorded: AtomicBool,
    plan: Mutex<Plan>,
    mover: mover::Mover,
    /// As bits.
    held: AtomicU8,
    shown: AtomicBool,
    session: Mutex<Option<Session>>,
    own_escape: Mutex<Option<Instant>>,
    glow_followed: Mutex<Option<Instant>>,
    /// It goes back once it has answered.
    stepped_from: Mutex<Option<PhysicalPosition<i32>>>,
    hit: Mutex<Vec<hit::Shape>>,
    /// Where its body is in a window hidden now.
    hit_seen: Mutex<Vec<hit::Shape>>,
    agent_pressing: AtomicBool,
    passing: AtomicBool,
    spot: Mutex<Option<handoff::Spot>>,
    spot_seen: Mutex<Option<(i32, i32)>>,
    /// It flies back there when the user leaves the app.
    handed_from: Mutex<Option<PhysicalPosition<i32>>>,
    /// A trip of an older change gives way to a newer one.
    handoff: AtomicU64,
    marks: marks::Kept,
}

impl Overlay {
    fn wanted(&self) -> bool {
        self.floating.load(Ordering::Relaxed) || self.held.load(Ordering::Relaxed) != 0
    }

    fn pinned(&self) -> bool {
        self.pinned.load(Ordering::Relaxed)
    }

    fn scale(&self) -> f64 {
        match self.size.load(Ordering::Relaxed) {
            0 => 1.0,
            percent => f64::from(percent) / 100.0,
        }
    }

    fn settings(&self) -> DroppySettings {
        DroppySettings {
            pinned: self.pinned(),
            size: (self.scale() * 100.0).round() as u16,
            recorded: !self.unrecorded.load(Ordering::Relaxed),
        }
    }

    fn controlling(&self) -> bool {
        self.session
            .lock()
            .map(|session| session.is_some())
            .unwrap_or(false)
    }
}

pub fn create(app: &AppHandle) -> tauri::Result<()> {
    let droppy = WebviewWindowBuilder::new(app, DROPPY, WebviewUrl::App("index.html".into()))
        .title("Droppy")
        .initialization_script("window.__DROPPY_VIEW__ = 'droppy';")
        .inner_size(DROPPY_SIZE.0, DROPPY_SIZE.1)
        .transparent(true)
        .decorations(false)
        .shadow(false)
        .always_on_top(true)
        // macOS: WebKit stops drawing a page it takes for covered (a Space switching, another program coming forward).
        .background_throttling(BackgroundThrottlingPolicy::Disabled)
        .skip_taskbar(true)
        .resizable(false)
        .focused(false)
        .visible(false)
        .build()?;

    let glow = WebviewWindowBuilder::new(app, GLOW, WebviewUrl::App("index.html".into()))
        .title("Droppy is using the computer")
        .initialization_script("window.__DROPPY_VIEW__ = 'glow';")
        .transparent(true)
        .decorations(false)
        .shadow(false)
        .always_on_top(true)
        // macOS: WebKit stops drawing a page it takes for covered (a Space switching, another program coming forward).
        .background_throttling(BackgroundThrottlingPolicy::Disabled)
        .skip_taskbar(true)
        .resizable(false)
        .focusable(false)
        .focused(false)
        .visible(false)
        .build()?;

    glow.set_ignore_cursor_events(true)?;
    for window in [&droppy, &glow] {
        without_frame(window);
    }
    park_droppy(app, &droppy);
    screens::watch(app);
    watch_pointer(app);
    mover::run(app, DROPPY);

    if let Some(main) = app.get_webview_window(MAIN) {
        let handle = app.clone();

        main.on_window_event(move |event| match event {
            WindowEvent::Focused(focused) => main_focus_changed(&handle, *focused),
            WindowEvent::Moved(_) | WindowEvent::Resized(_) => handoff::window_moved(&handle),
            _ => {}
        });
    }

    Ok(())
}

fn main_focus_changed(app: &AppHandle, focused: bool) {
    let overlay = app.state::<Overlay>();

    if overlay.controlling() {
        return;
    }

    if focused {
        handoff::into_main(app);
    } else if overlay.wanted() && !overlay.shown.load(Ordering::Relaxed) {
        // A focus that moved to Droppy itself keeps it shown: only another program's window counts.
        handoff::out_of_main(app);
    } else if overlay.wanted() {
        // Still out, landing: the user left again before it landed, so it turns back instead of going.
        handoff::turn_back(app);
    }
}

fn show_droppy(app: &AppHandle, show: bool) {
    let Some(droppy) = app.get_webview_window(DROPPY) else {
        return;
    };
    let overlay = app.state::<Overlay>();

    if overlay.shown.swap(show, Ordering::Relaxed) == show {
        return;
    }

    // A hidden webview still counts itself visible: Droppy's page is told, so it stops drawing.
    let _ = app.emit_to(MAIN, "overlay:droppy-shown", show);
    let _ = app.emit_to(DROPPY, "overlay:droppy-shown", show);

    if show {
        keep_on_screen(app, &droppy);
        let _ = droppy.show();
        after_show(&droppy);

        return;
    }

    // A see-through window hidden at once leaves its last picture on the screen: the page empties itself first.
    let handle = app.clone();

    std::thread::spawn(move || {
        std::thread::sleep(Duration::from_millis(HIDE_AFTER_MS));

        if !handle.state::<Overlay>().shown.load(Ordering::Relaxed) {
            if let Some(droppy) = handle.get_webview_window(DROPPY) {
                let _ = droppy.hide();
            }
        }
    });
}

/// The page sees the pointer only over its own small window.
fn watch_pointer(app: &AppHandle) {
    let handle = app.clone();

    std::thread::spawn(move || {
        let mut told = (f64::NAN, f64::NAN);
        let buttons = crate::system::buttons::current();

        loop {
            if !handle.state::<Overlay>().shown.load(Ordering::Relaxed) {
                told = (f64::NAN, f64::NAN);
                std::thread::sleep(POINTER_IDLE);

                continue;
            }

            std::thread::sleep(POINTER_EVERY);

            let (Ok(pointer), Some(droppy)) =
                (handle.cursor_position(), handle.get_webview_window(DROPPY))
            else {
                continue;
            };
            let (Ok(place), Ok(scale)) = (droppy.inner_position(), droppy.scale_factor()) else {
                continue;
            };
            let at = (
                ((pointer.x - f64::from(place.x)) / scale).round(),
                ((pointer.y - f64::from(place.y)) / scale).round(),
            );

            if at != told {
                told = at;
                let _ = handle.emit_to(DROPPY, "droppy:pointer", (at.0, at.1));
            }

            let overlay = handle.state::<Overlay>();
            let pressing = overlay.agent_pressing.load(Ordering::Relaxed);

            if let Some(through) =
                hit::wanted(&hit::shapes(&handle), at, pressing, buttons.any_down())
            {
                hit::let_through(&droppy, &overlay, through);
            }
        }
    });
}

/// "Droppy on top" goes off and nothing holds it, so it stays hidden until switched on again.
pub fn hide_droppy(app: &AppHandle) {
    let overlay = app.state::<Overlay>();
    overlay.floating.store(false, Ordering::Relaxed);
    overlay.held.store(0, Ordering::Relaxed);
    show_droppy(app, false);
}

pub fn set_floating(app: &AppHandle, enabled: bool) {
    app.state::<Overlay>()
        .floating
        .store(enabled, Ordering::Relaxed);

    // A window hidden in the tray (or minimized) while it had the focus still says it is focused: it is not in front.
    let main_in_front = app.get_webview_window(MAIN).is_none_or(|main| {
        main.is_focused().unwrap_or(true)
            && main.is_visible().unwrap_or(true)
            && !main.is_minimized().unwrap_or(false)
    });

    if !app.state::<Overlay>().controlling() {
        show_droppy(app, app.state::<Overlay>().wanted() && !main_in_front);
    }
}

/// Once nothing holds it, it follows the setting again.
pub fn hold(app: &AppHandle, hold: Hold, on: bool) {
    let overlay = app.state::<Overlay>();

    if on {
        overlay.held.fetch_or(hold.bit(), Ordering::Relaxed);
    } else {
        overlay.held.fetch_and(!hold.bit(), Ordering::Relaxed);
    }

    let floating = overlay.floating.load(Ordering::Relaxed);

    set_floating(app, floating);

    let home = if on {
        None
    } else {
        overlay
            .stepped_from
            .lock()
            .ok()
            .and_then(|mut from| from.take())
    };

    if let (Hold::Answer, Some(home)) = (hold, home) {
        slide_home(app, home);
    }
}

pub fn observing(app: &AppHandle) -> bool {
    app.state::<Overlay>().held.load(Ordering::Relaxed) & Hold::Observer.bit() != 0
}

pub fn begin_control(app: &AppHandle, hands: bool) {
    let overlay = app.state::<Overlay>();
    let Ok(mut session) = overlay.session.lock() else {
        return;
    };

    if let Some(open) = session.as_mut() {
        let lights = hands && !open.hands;

        open.hands |= hands;
        drop(session);

        if lights {
            hands_on(app);
        }

        return;
    }

    let main = app.get_webview_window(MAIN);
    let main_was_front = main.as_ref().is_some_and(|main| {
        main.is_focused().unwrap_or(false) && !main.is_minimized().unwrap_or(false)
    });

    *session = Some(Session {
        main_was_front,
        droppy_was_shown: overlay.shown.load(Ordering::Relaxed),
        pointed: false,
        marked: false,
        droppy_at: app
            .get_webview_window(DROPPY)
            .and_then(|droppy| droppy.outer_position().ok()),
        hands,
    });
    drop(session);
    forget_plan(app);

    if main_was_front {
        if let Some(main) = main.as_ref() {
            let _ = main.minimize();
        }
    }

    show_droppy(app, true);
    let _ = app.emit_to(DROPPY, "overlay:controlling", true);

    if hands {
        hands_on(app);
    }
}

fn hands_on(app: &AppHandle) {
    let pointer = app
        .cursor_position()
        .ok()
        .map(|at| (at.x.round() as i32, at.y.round() as i32));

    light_glow(app, pointer);
    listen_for_escape(app, true);
    let _ = app.emit_to(GLOW, "overlay:controlling", true);
}

fn hands(overlay: &Overlay) -> bool {
    overlay
        .session
        .lock()
        .is_ok_and(|session| session.as_ref().is_some_and(|session| session.hands))
}

/// Droppy comes back if it was in front when the agent began.
pub fn end_control(app: &AppHandle) {
    let overlay = app.state::<Overlay>();
    let Some(session) = overlay
        .session
        .lock()
        .ok()
        .and_then(|mut session| session.take())
    else {
        return;
    };

    if session.hands {
        listen_for_escape(app, false);
    }

    let _ = app.emit_to(DROPPY, "overlay:controlling", false);

    // A place the agent pointed at stays ringed for its moment, marks while the user looks at them; then the glow goes.
    let handle = app.clone();

    std::thread::spawn(move || {
        if session.pointed {
            std::thread::sleep(Duration::from_millis(HIGHLIGHT_LINGER_MS));
        }

        marks::wait_gone(&handle);

        if handle.state::<Overlay>().controlling() {
            return;
        }

        let _ = handle.emit_to(GLOW, "overlay:controlling", false);

        if let Some(glow) = handle.get_webview_window(GLOW) {
            let _ = glow.hide();
        }

        if let Some(home) = session.droppy_at {
            slide_home(&handle, home);
        }
    });

    // What the agent showed (a place, marks) stays in view: the main window and Droppy keep off it.
    let showed = session.pointed || session.marked;

    if session.main_was_front && !showed {
        open_main(app);
    } else if !showed && !session.droppy_was_shown && !overlay.wanted() {
        // After pointing at something Droppy stays by it: Droppy is away, and Droppy is how to reach it.
        show_droppy(app, false);
    }
}

fn out_of_captures(app: &AppHandle, out: bool) {
    for label in [DROPPY, GLOW] {
        if let Some(window) = app.get_webview_window(label) {
            out_of_capture(&window, out);
        }
    }
}

pub fn open_main(app: &AppHandle) {
    if let Some(main) = app.get_webview_window(MAIN) {
        let _ = main.unminimize();
        let _ = main.show();
        let _ = main.set_focus();
    }
}

/// Physical pixels; the glow goes to its screen, now and then.
pub fn follow_pointer(app: &AppHandle, point: (i32, i32)) {
    let overlay = app.state::<Overlay>();

    if !hands(&overlay) {
        return;
    }

    let due = overlay.glow_followed.lock().is_ok_and(|mut last| {
        let due = last.is_none_or(|at| at.elapsed() >= GLOW_EVERY);

        if due {
            *last = Some(Instant::now());
        }

        due
    });

    if due {
        light_glow(app, Some(point));
    }
}

/// The next Esc within a moment is not the user's.
pub fn own_escape(app: &AppHandle) {
    if let Ok(mut pressed) = app.state::<Overlay>().own_escape.lock() {
        *pressed = Some(Instant::now());
    }

    // A registered hotkey swallows the key: let the agent's own Esc through to the program, then listen again.
    listen_for_escape(app, false);
    let handle = app.clone();

    std::thread::spawn(move || {
        std::thread::sleep(OWN_ESCAPE);

        if handle.state::<Overlay>().controlling() {
            listen_for_escape(&handle, true);
        }
    });
}

/// The main screen when there is none yet.
fn light_glow(app: &AppHandle, point: Option<(i32, i32)>) {
    let Some(glow) = app.get_webview_window(GLOW) else {
        return;
    };
    let monitor = match point {
        Some((x, y)) => app
            .monitor_from_point(f64::from(x), f64::from(y))
            .ok()
            .flatten(),
        None => app.primary_monitor().ok().flatten(),
    };
    let Some(monitor) = monitor else { return };
    let position = *monitor.position();
    let size = glow_size(*monitor.size());

    if glow.outer_position().ok() != Some(position) || glow.outer_size().ok() != Some(size) {
        // The size first: macOS keeps a window's bottom-left corner as it grows, which would push its top off the screen.
        let _ = glow.set_size(size);
        let _ = glow.set_position(position);
    }

    if !glow.is_visible().unwrap_or(false) {
        let _ = glow.show();
        after_show(&glow);
    }
}

fn listen_for_escape(app: &AppHandle, on: bool) {
    use tauri_plugin_global_shortcut::{Code, GlobalShortcutExt, Shortcut};

    let escape = Shortcut::new(None, Code::Escape);
    let shortcuts = app.global_shortcut();

    let _ = if on {
        shortcuts.register(escape)
    } else {
        shortcuts.unregister(escape)
    };
}

pub fn escape_pressed(app: &AppHandle) {
    let overlay = app.state::<Overlay>();
    let own = overlay
        .own_escape
        .lock()
        .ok()
        .and_then(|pressed| *pressed)
        .is_some_and(|at| at.elapsed() < OWN_ESCAPE);

    if !own && hands(&overlay) {
        let _ = app.emit_to(MAIN, "overlay:request", "stop");
    }
}
