//! Quit asks the main window first, so what it holds is saved; once it is gone the whole app ends.

use std::sync::atomic::{AtomicBool, Ordering};
use std::time::Duration;

use tauri::menu::{Menu, MenuItem};
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
use tauri::{AppHandle, Emitter, Manager, WindowEvent};

use crate::overlay;

/// The next close of the main window really closes it.
static QUITTING: AtomicBool = AtomicBool::new(false);
/// What the main window gets to save before Quit closes it anyway, and before the app ends regardless.
const SAVE_GRACE: Duration = Duration::from_millis(1500);
const EXIT_GRACE: Duration = Duration::from_secs(6);

const OPEN: &str = "tray-open";
const ASK: &str = "tray-ask";
const RESET_PLACE: &str = "tray-reset-place";
const QUIT: &str = "tray-quit";

pub fn create(app: &AppHandle) -> tauri::Result<()> {
    let open = MenuItem::with_id(app, OPEN, "Show app", true, None::<&str>)?;
    let ask = MenuItem::with_id(app, ASK, "Ask Droppy…", true, None::<&str>)?;
    let reset = MenuItem::with_id(app, RESET_PLACE, "Reset Droppy's place", true, None::<&str>)?;
    let quit_item = MenuItem::with_id(app, QUIT, "Quit", true, None::<&str>)?;
    let menu = Menu::with_items(app, &[&open, &ask, &reset, &quit_item])?;
    let mut tray = TrayIconBuilder::with_id("droppy")
        .tooltip("Droppy")
        .menu(&menu)
        .show_menu_on_left_click(false);

    if let Some(icon) = app.default_window_icon() {
        tray = tray.icon(icon.clone());
    }

    tray.on_menu_event(|app, event| match event.id().as_ref() {
        OPEN => overlay::open_main(app),
        ASK => crate::launcher::toggle(app),
        RESET_PLACE => overlay::reset_droppy(app),
        QUIT => quit(app),
        _ => {}
    })
    .on_tray_icon_event(|tray, event| {
        if let TrayIconEvent::Click {
            button: MouseButton::Left,
            button_state: MouseButtonState::Up,
            ..
        } = event
        {
            overlay::open_main(tray.app_handle());
        }
    })
    .build(app)?;

    // Closing the window puts Droppy away; once Quit was chosen it closes, and its going ends the app,
    // Droppy's windows too.
    if let Some(main) = app.get_webview_window("main") {
        let handle = app.clone();
        let window = main.clone();

        main.on_window_event(move |event| match event {
            WindowEvent::CloseRequested { api, .. } if !QUITTING.load(Ordering::Relaxed) => {
                api.prevent_close();
                let _ = window.hide();
            }
            WindowEvent::Destroyed => handle.exit(0),
            _ => {}
        });
    }

    Ok(())
}

/// If the main window does not close, it is closed, and the app ends anyway.
fn quit(app: &AppHandle) {
    QUITTING.store(true, Ordering::Relaxed);

    let Some(main) = app.get_webview_window("main") else {
        app.exit(0);

        return;
    };

    let _ = app.emit_to("main", "app:quit", ());
    let handle = app.clone();

    std::thread::spawn(move || {
        std::thread::sleep(SAVE_GRACE);
        let _ = main.close();
        std::thread::sleep(EXIT_GRACE);
        handle.exit(0);
    });
}
