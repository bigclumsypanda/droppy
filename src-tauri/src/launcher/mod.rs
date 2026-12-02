//! A bar summoned from any program by a shortcut or a knock. It takes the front while up (to be typed into) and gives
//! it back to the user's window when it goes (Enter, Esc, a click elsewhere). The request goes to the main window's
//! chat (`launcher:submit`).

mod knock;
mod shot;

use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};

use serde::{Deserialize, Serialize};
use tauri::utils::config::BackgroundThrottlingPolicy;
use tauri::{
    AppHandle, Emitter, Manager, PhysicalPosition, PhysicalSize, WebviewUrl, WebviewWindowBuilder,
    WindowEvent,
};
use tauri_plugin_global_shortcut::{GlobalShortcutExt, Shortcut};

use crate::overlay;
use crate::system::foreground;
use crate::system::keys::{self, KeyWatch};

pub use knock::{Knock, KnockKey};

pub const LAUNCHER: &str = "launcher";
const MAIN: &str = "main";

/// The bar and the room under it for what is heard.
const SIZE: (f64, f64) = (720.0, 176.0);
/// Share of the screen's height from the top.
const HEIGHT_SHARE: f64 = 0.24;
/// The page empties itself this long before its window hides: a see-through window keeps its last picture.
const HIDE_AFTER: Duration = Duration::from_millis(120);
/// The fewest taps (a double tap, which ordinary typing rarely makes), and a bound for nonsense.
pub const KNOCK_TIMES: (u32, u32) = (2, 20);
/// A prompt shortcut's knock, with its id (`hotkeys`).
pub const PROMPT_EVENT: &str = "hotkey:prompt";
/// How long the summoning keys are waited for to be let go, how often it looks, and the moment more the system gets
/// to tell their window.
const RELEASE_AT_MOST: Duration = Duration::from_millis(1500);
const RELEASE_TICK: Duration = Duration::from_millis(10);
const RELEASE_SETTLE: Duration = Duration::from_millis(40);
/// Just summoned, a focus lost (the user's program taking it back) is taken again instead of sending the bar away.
const FOCUS_GRACE: Duration = Duration::from_millis(600);
const REFOCUS_AFTER: Duration = Duration::from_millis(40);

#[derive(Debug, Clone, Deserialize)]
#[serde(tag = "kind", rename_all = "camelCase", deny_unknown_fields)]
pub enum Summon {
    Off,
    Knock { key: KnockKey, times: u32 },
    Shortcut { keys: String },
}

#[derive(Default)]
pub struct Launcher {
    shown: AtomicBool,
    summoned_at: Mutex<Option<Instant>>,
    /// It gets the front back.
    previous: Mutex<Option<isize>>,
    shortcut: Mutex<Option<Shortcut>>,
    watch: Mutex<Option<Box<dyn KeyWatch>>>,
    knocks: Arc<Mutex<Vec<(Knocked, Knock)>>>,
}

#[derive(Clone, PartialEq, Eq)]
pub enum Knocked {
    Launcher,
    Prompt(String),
}

pub fn create(app: &AppHandle) -> tauri::Result<()> {
    let window = WebviewWindowBuilder::new(app, LAUNCHER, WebviewUrl::App("index.html".into()))
        .title("Ask Droppy")
        .initialization_script("window.__DROPPY_VIEW__ = 'launcher';")
        .inner_size(SIZE.0, SIZE.1)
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

    overlay::without_frame(&window);
    overlay::hide_from_capture(&window);

    let handle = app.clone();

    // Clicked away from: the front is already the user's. Just summoned, it was the user's program taking it back: the
    // bar takes it again.
    window.on_window_event(move |event| {
        if let WindowEvent::Focused(false) = event {
            if just_summoned(&handle) {
                take_front_again(&handle);
            } else {
                dismiss(&handle, false);
            }
        }
    });

    Ok(())
}

/// A shortcut another program holds is refused with a reason.
pub fn configure(app: &AppHandle, summon: Summon) -> Result<(), String> {
    let launcher = app.state::<Launcher>();

    if let Some(old) = launcher
        .shortcut
        .lock()
        .ok()
        .and_then(|mut held| held.take())
    {
        let _ = app.global_shortcut().unregister(old);
    }

    match summon {
        Summon::Off => set_knocks(app, |knocked| *knocked == Knocked::Launcher, Vec::new()),
        Summon::Shortcut { keys } => {
            set_knocks(app, |knocked| *knocked == Knocked::Launcher, Vec::new())?;
            let shortcut = register(app, &keys)?;

            if let Ok(mut held) = launcher.shortcut.lock() {
                *held = Some(shortcut);
            }

            Ok(())
        }
        Summon::Knock { key, times } => set_knocks(
            app,
            |knocked| *knocked == Knocked::Launcher,
            vec![(Knocked::Launcher, knock(key, times))],
        ),
    }
}

pub fn knock(key: KnockKey, times: u32) -> Knock {
    Knock::new(key, times.clamp(KNOCK_TIMES.0, KNOCK_TIMES.1))
}

/// One another program holds is refused with a reason.
pub fn register(app: &AppHandle, keys: &str) -> Result<Shortcut, String> {
    let shortcut: Shortcut = keys
        .parse()
        .map_err(|_| format!("\"{keys}\" is not a shortcut"))?;

    app.global_shortcut()
        .register(shortcut)
        .map_err(|_| format!("{keys} is taken by another program"))?;

    Ok(shortcut)
}

/// Raw input has one target per process, so the bar's knock and the prompts' share one watch, running while any knock
/// is set.
pub fn set_knocks(
    app: &AppHandle,
    replaced: impl Fn(&Knocked) -> bool,
    added: Vec<(Knocked, Knock)>,
) -> Result<(), String> {
    let launcher = app.state::<Launcher>();
    let none = {
        let mut knocks = launcher.knocks.lock().map_err(|error| error.to_string())?;

        knocks.retain(|(knocked, _)| !replaced(knocked));
        knocks.extend(added);
        knocks.is_empty()
    };
    let mut watch = launcher.watch.lock().map_err(|error| error.to_string())?;

    if none {
        if let Some(mut watch) = watch.take() {
            watch.stop();
        }

        return Ok(());
    }

    if watch.is_some() {
        return Ok(());
    }

    let (heard, keys_heard) = std::sync::mpsc::channel();
    let mut started = keys::watcher();

    started.start(heard)?;
    *watch = Some(started);

    let handle = app.clone();
    let knocks = launcher.knocks.clone();

    // Ends when the watch stops: it lets go of the channel.
    std::thread::spawn(move || {
        for event in keys_heard {
            let now = Instant::now();
            let heard: Vec<Knocked> = knocks
                .lock()
                .map(|mut knocks| {
                    knocks
                        .iter_mut()
                        .filter_map(|(knocked, knock)| {
                            knock.hear(event, now).then(|| knocked.clone())
                        })
                        .collect()
                })
                .unwrap_or_default();

            for knocked in heard {
                match knocked {
                    Knocked::Launcher => toggle_when_released(&handle),
                    Knocked::Prompt(id) => {
                        let _ = handle.emit_to(MAIN, PROMPT_EVENT, id);
                    }
                }
            }
        }
    });

    Ok(())
}

pub fn summons(app: &AppHandle, shortcut: &Shortcut) -> bool {
    app.state::<Launcher>()
        .shortcut
        .lock()
        .ok()
        .and_then(|held| *held)
        .is_some_and(|held| held.id() == shortcut.id())
}

/// Shown once the summoning keys are let go and the system has told their window. Droppy hears a key before that
/// window does: taking the front at once leaves the bar thinking Ctrl is held, and a layout switch (Win+Space, which
/// PowerToys sends for Caps Lock) then arrives as Ctrl+Win+Space and switches nothing.
pub fn toggle_when_released(app: &AppHandle) {
    let handle = app.clone();

    std::thread::spawn(move || {
        let started = Instant::now();

        while crate::system::keys::modifiers_held() && started.elapsed() < RELEASE_AT_MOST {
            std::thread::sleep(RELEASE_TICK);
        }

        std::thread::sleep(RELEASE_SETTLE);
        toggle(&handle);
    });
}

/// Windows are moved on the main thread, whichever thread heard the knock.
pub fn toggle(app: &AppHandle) {
    let handle = app.clone();

    let _ = app.run_on_main_thread(move || {
        if handle.state::<Launcher>().shown.load(Ordering::Relaxed) {
            dismiss(&handle, true);
        } else {
            summon(&handle);
        }
    });
}

fn just_summoned(app: &AppHandle) -> bool {
    app.state::<Launcher>()
        .summoned_at
        .lock()
        .ok()
        .and_then(|at| *at)
        .is_some_and(|at| at.elapsed() < FOCUS_GRACE)
}

fn take_front_again(app: &AppHandle) {
    let handle = app.clone();

    std::thread::spawn(move || {
        std::thread::sleep(REFOCUS_AFTER);

        let inner = handle.clone();
        let _ = handle.run_on_main_thread(move || {
            if !inner.state::<Launcher>().shown.load(Ordering::Relaxed) {
                return;
            }

            if let Some(window) = inner.get_webview_window(LAUNCHER) {
                foreground::current().take(&window);
            }
        });
    });
}

fn summon(app: &AppHandle) {
    let Some(window) = app.get_webview_window(LAUNCHER) else {
        return;
    };
    let launcher = app.state::<Launcher>();
    let front = foreground::current();

    if launcher.shown.swap(true, Ordering::Relaxed) {
        return;
    }

    if let Ok(mut previous) = launcher.previous.lock() {
        *previous = front.remember();
    }

    if let Ok(mut at) = launcher.summoned_at.lock() {
        *at = Some(Instant::now());
    }

    // Droppy steps aside only if the bar would cover it.
    if let Some((x, y, scale)) = place(app, &window) {
        overlay::make_room(
            app,
            overlay::Rect::new(x, y, (SIZE.0 * scale) as i32, (SIZE.1 * scale) as i32),
        );
    }

    let _ = app.emit_to(LAUNCHER, "launcher:summoned", ());
    let _ = app.emit_to(MAIN, "launcher:summoned", ());
    let _ = window.show();
    // Placed again once shown: a hidden window learns of a changed resolution or scale only as it shows (Windows moves it
    // then by the old screen's numbers).
    let _ = place(app, &window);
    overlay::after_show(&window);

    front.take(&window);
}

/// `give_back`: the user's window gets the front again (not when they clicked elsewhere).
pub fn dismiss(app: &AppHandle, give_back: bool) {
    let launcher = app.state::<Launcher>();

    if !launcher.shown.swap(false, Ordering::Relaxed) {
        return;
    }

    let previous = launcher
        .previous
        .lock()
        .ok()
        .and_then(|mut previous| previous.take());

    let _ = app.emit_to(LAUNCHER, "launcher:dismissed", ());
    let _ = app.emit_to(MAIN, "launcher:dismissed", ());

    let handle = app.clone();

    std::thread::spawn(move || {
        std::thread::sleep(HIDE_AFTER);

        // Summoned again meanwhile: it stays.
        if handle.state::<Launcher>().shown.load(Ordering::Relaxed) {
            return;
        }

        if let Some(window) = handle.get_webview_window(LAUNCHER) {
            let _ = window.hide();
        }

        if let (true, Some(previous)) = (give_back, previous) {
            foreground::current().give_back(previous);
        }
    });
}

/// With a picture of the screen behind the bar for Shift+Enter (the text may then be empty), into a new chat for
/// Ctrl+Enter.
pub fn submit(app: &AppHandle, ask: Ask) {
    let text = ask.text.trim().to_string();

    if text.is_empty() && !ask.screenshot {
        dismiss(app, true);

        return;
    }

    // Read before the bar goes: the screen pictured is the one it was on.
    let center = app.get_webview_window(LAUNCHER).and_then(|window| {
        let position = window.outer_position().ok()?;
        let size = window.outer_size().ok()?;

        Some((
            position.x + size.width as i32 / 2,
            position.y + size.height as i32 / 2,
        ))
    });

    dismiss(app, true);

    let mut asked = Asked {
        text,
        new_chat: ask.new_chat,
        picture: None,
        picture_error: None,
    };

    if !ask.screenshot {
        let _ = app.emit_to(MAIN, "launcher:submit", asked);

        return;
    }

    // Off the IPC thread: a whole screen takes a moment to encode. The bar is kept out of the picture, so it may still be
    // fading.
    let handle = app.clone();

    std::thread::spawn(move || {
        match center
            .ok_or_else(|| "the bar's place is unknown".to_string())
            .and_then(shot::screen_at)
        {
            Ok(picture) => asked.picture = Some(picture),
            Err(error) => asked.picture_error = Some(error),
        }

        let _ = handle.emit_to(MAIN, "launcher:submit", asked);
    });
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct Ask {
    text: String,
    #[serde(default)]
    screenshot: bool,
    #[serde(default)]
    new_chat: bool,
}

/// `launcher:submit`.
#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
struct Asked {
    text: String,
    new_chat: bool,
    picture: Option<shot::ScreenShot>,
    picture_error: Option<String>,
}

/// The middle of the pointer's screen, a quarter of the way down; also answers the screen's scale.
fn place(app: &AppHandle, window: &tauri::WebviewWindow) -> Option<(i32, i32, f64)> {
    let monitor = app
        .cursor_position()
        .ok()
        .and_then(|pointer| app.monitor_from_point(pointer.x, pointer.y).ok().flatten())
        .or_else(|| app.primary_monitor().ok().flatten());

    let monitor = monitor?;
    let area = monitor.work_area();
    let scale = monitor.scale_factor();
    let width = (SIZE.0 * scale) as i32;
    let x = area.position.x + (area.size.width as i32 - width) / 2;
    let y = area.position.y + (f64::from(area.size.height) * HEIGHT_SHARE) as i32;

    // Sized in the target screen's own pixels (a logical size would use the scale the window last knew, stale after a
    // resolution change or a move between screens). Size first: macOS keeps a window's bottom-left corner as it grows,
    // which would move its top.
    let _ = window.set_size(PhysicalSize::new(width as u32, (SIZE.1 * scale) as u32));
    let _ = window.set_position(PhysicalPosition::new(x, y));

    Some((x, y, scale))
}
