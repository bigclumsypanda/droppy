//! A native menu: the small see-through window has no room for one of its own.

use tauri::menu::{CheckMenuItem, Menu, MenuEvent, MenuItem, PredefinedMenuItem, Submenu};
use tauri::{AppHandle, Emitter, Manager};

use crate::{launcher, overlay};

const OBSERVER: &str = "droppy-menu-observer";
const LISTEN: &str = "droppy-menu-listen";
const ASK: &str = "droppy-menu-ask";
const OPEN: &str = "droppy-menu-open";
const HIDE: &str = "droppy-menu-hide";
const PIN: &str = "droppy-menu-pin";
/// Looks a tick apart, waiting for the press that asked for the menu to end.
const RELEASE_TRIES: u32 = 60;
const RELEASE_TICK_MS: u64 = 16;

/// This prefix and the percentage.
const SIZE: &str = "droppy-menu-size-";

/// At once, or once Droppy is in front where the system opens menus only for the program in front
/// (`Foreground::ready_for_menu`).
pub fn show(app: &AppHandle) -> tauri::Result<()> {
    let Some(droppy) = app.get_webview_window(overlay::DROPPY) else {
        return Ok(());
    };

    if !crate::system::foreground::current().ready_for_menu(&droppy) {
        return pop_up(app, &droppy);
    }

    let app = app.clone();

    std::thread::spawn(move || {
        crate::system::foreground::current().wait_for_front();
        // The press that asked for it is over first: the menu opens on the press, and its letting go would close it.
        wait_for_release();

        let handle = app.clone();
        let _ = app.run_on_main_thread(move || {
            if let Some(droppy) = handle.get_webview_window(overlay::DROPPY) {
                let _ = pop_up(&handle, &droppy);
            }
        });
    });

    Ok(())
}

/// A moment at most.
fn wait_for_release() {
    let buttons = crate::system::buttons::current();

    for _ in 0..RELEASE_TRIES {
        if !buttons.any_down() {
            return;
        }

        std::thread::sleep(std::time::Duration::from_millis(RELEASE_TICK_MS));
    }
}

/// Main thread only.
fn pop_up(app: &AppHandle, droppy: &tauri::WebviewWindow) -> tauri::Result<()> {
    let observer = CheckMenuItem::with_id(
        app,
        OBSERVER,
        "Watch my screen",
        true,
        overlay::observing(app),
        None::<&str>,
    )?;
    let listen = MenuItem::with_id(app, LISTEN, "Listen", true, None::<&str>)?;
    let ask = MenuItem::with_id(app, ASK, "Ask in writing…", true, None::<&str>)?;
    let open = MenuItem::with_id(app, OPEN, "Open", true, None::<&str>)?;
    let hide = MenuItem::with_id(app, HIDE, "Hide", true, None::<&str>)?;
    let settings = overlay::droppy_settings(app);
    let pin = CheckMenuItem::with_id(
        app,
        PIN,
        "Stay in place",
        true,
        settings.pinned,
        None::<&str>,
    )?;
    let sizes = overlay::SIZES
        .iter()
        .map(|(percent, name)| {
            CheckMenuItem::with_id(
                app,
                format!("{SIZE}{percent}"),
                *name,
                true,
                *percent == settings.size,
                None::<&str>,
            )
        })
        .collect::<tauri::Result<Vec<_>>>()?;
    let size_items: Vec<&dyn tauri::menu::IsMenuItem<tauri::Wry>> = sizes
        .iter()
        .map(|item| item as &dyn tauri::menu::IsMenuItem<tauri::Wry>)
        .collect();
    let size = Submenu::with_items(app, "Size", true, &size_items)?;
    let line = PredefinedMenuItem::separator(app)?;
    let second_line = PredefinedMenuItem::separator(app)?;
    let menu = Menu::with_items(
        app,
        &[
            &observer,
            &listen,
            &ask,
            &line,
            &pin,
            &size,
            &second_line,
            &open,
            &hide,
        ],
    )?;

    open_at_pointer(droppy, &menu)
}

/// macOS opens a menu placed in no window on its program's desktop, not over the full-screen program Droppy stands
/// on; placed in Droppy's own window, it opens there.
fn open_at_pointer(droppy: &tauri::WebviewWindow, menu: &Menu<tauri::Wry>) -> tauri::Result<()> {
    #[cfg(target_os = "macos")]
    if let (Ok(pointer), Ok(corner)) = (droppy.cursor_position(), droppy.inner_position()) {
        let inside = tauri::PhysicalPosition::new(
            pointer.x - f64::from(corner.x),
            pointer.y - f64::from(corner.y),
        );

        return droppy.popup_menu_at(menu, inside);
    }

    droppy.popup_menu(menu)
}

pub fn picked(app: &AppHandle, event: MenuEvent) {
    match event.id().as_ref() {
        OBSERVER => {
            let _ = app.emit_to("main", "overlay:request", "observer");
        }
        LISTEN => {
            let _ = app.emit_to("main", "overlay:request", "press");
        }
        ASK => launcher::toggle(app),
        OPEN => overlay::open_main(app),
        HIDE => {
            overlay::hide_droppy(app);
            let _ = app.emit_to("main", "overlay:request", "hide");
        }
        PIN => overlay::set_pinned(app, !overlay::droppy_settings(app).pinned),
        other => {
            if let Some(percent) = other
                .strip_prefix(SIZE)
                .and_then(|percent| percent.parse::<u16>().ok())
            {
                overlay::set_size(app, percent);
            }
        }
    }
}
