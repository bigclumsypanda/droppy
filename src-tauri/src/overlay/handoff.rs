//! The floating Droppy and the page's companion are one: coming into the app, it flies to where the page draws the
//! companion and only then goes; leaving, it appears there and flies back. A newer change of the front cuts an older
//! trip short.

use std::sync::atomic::Ordering;
use std::time::{Duration, Instant};

use serde::Deserialize;
use tauri::{AppHandle, Emitter, Manager, PhysicalPosition, WebviewWindow};

use super::{hit, show_droppy, Overlay, Rect, DROPPY, MAIN};
use crate::system::pages;

const LANDING_AT_MOST: Duration = Duration::from_millis(900);
const LANDING_TICK: Duration = Duration::from_millis(16);
/// The page fades as long.
const CROSSFADE: Duration = Duration::from_millis(220);

/// In its CSS pixels.
#[derive(Debug, Clone, Copy, PartialEq, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct Spot {
    pub x: f64,
    pub y: f64,
    pub width: f64,
    pub height: f64,
}

/// None: it shows none now.
pub fn set_spot(app: &AppHandle, spot: Option<Spot>) {
    if let Ok(mut held) = app.state::<Overlay>().spot.lock() {
        *held = spot;
    }

    // Kept for when the window is no longer on screen to tell.
    let _ = spot_on_desktop(app);
}

/// When the window is off screen (the system parks it elsewhere), where it last showed it.
fn spot_on_desktop(app: &AppHandle) -> Option<(i32, i32)> {
    let overlay = app.state::<Overlay>();
    let spot = *overlay.spot.lock().ok()?;
    let main = app.get_webview_window(MAIN)?;
    let geometry = pages::current();

    if !geometry.on_screen(&main) {
        return spot.and(*overlay.spot_seen.lock().ok()?);
    }

    let middle = geometry.to_desktop(
        &main,
        (spot?.x + spot?.width / 2.0, spot?.y + spot?.height / 2.0),
    )?;

    if let Ok(mut seen) = overlay.spot_seen.lock() {
        *seen = Some(middle);
    }

    Some(middle)
}

/// Its window's middle before its page said where it is.
fn body_offset(app: &AppHandle, droppy: &WebviewWindow) -> Option<(i32, i32)> {
    let corner = droppy.outer_position().ok()?;
    let size = droppy.outer_size().ok()?;
    let scale = droppy.scale_factor().ok()?;
    let window = Rect::new(corner.x, corner.y, size.width as i32, size.height as i32);
    let body =
        hit::on_desktop(&hit::seen_shapes(app), (corner.x, corner.y), scale).unwrap_or(window);
    let middle = body.center();

    Some((middle.0 - corner.x, middle.1 - corner.y))
}

fn corner_for(middle: (i32, i32), offset: (i32, i32)) -> (i32, i32) {
    (middle.0 - offset.0, middle.1 - offset.1)
}

pub(super) fn into_main(app: &AppHandle) {
    let overlay = app.state::<Overlay>();
    let turn = overlay.handoff.fetch_add(1, Ordering::Relaxed) + 1;
    let Some(droppy) = app.get_webview_window(DROPPY) else {
        return;
    };
    let target = spot_on_desktop(app);

    // Not out, pinned where the user put it, or nowhere to land: it simply goes.
    let (true, false, Some(middle), Some(offset), Ok(corner), Ok(size)) = (
        overlay.shown.load(Ordering::Relaxed),
        overlay.pinned(),
        target,
        body_offset(app, &droppy),
        droppy.outer_position(),
        droppy.outer_size(),
    ) else {
        show_droppy(app, false);

        return;
    };
    let goal = corner_for(middle, offset);

    if let Ok(mut from) = overlay.handed_from.lock() {
        if from.is_none() {
            *from = Some(corner);
        }
    }

    overlay.mover.go(
        (corner.x, corner.y),
        goal,
        (size.width as i32, size.height as i32),
        None,
    );

    let handle = app.clone();

    std::thread::spawn(move || {
        let started = Instant::now();
        let overlay = handle.state::<Overlay>();

        while started.elapsed() < LANDING_AT_MOST && overlay.mover.goal() == Some(goal) {
            std::thread::sleep(LANDING_TICK);

            // The front changed again meanwhile: that change decides.
            if overlay.handoff.load(Ordering::Relaxed) != turn {
                return;
            }
        }

        if overlay.handoff.load(Ordering::Relaxed) != turn {
            return;
        }

        // Landed: the floating Droppy fades out while the page's companion fades in where it stands, then it goes.
        overlay.mover.stop();
        let _ = handle.emit_to(DROPPY, "droppy:landing", ());
        let _ = handle.emit_to(MAIN, "overlay:droppy-shown", false);
        std::thread::sleep(CROSSFADE);

        if overlay.handoff.load(Ordering::Relaxed) == turn {
            show_droppy(&handle, false);
        }
    });
}

pub(super) fn turn_back(app: &AppHandle) {
    let overlay = app.state::<Overlay>();

    overlay.handoff.fetch_add(1, Ordering::Relaxed);

    let home = overlay
        .handed_from
        .lock()
        .ok()
        .and_then(|mut from| from.take());
    let Some(droppy) = app.get_webview_window(DROPPY) else {
        return;
    };

    // Left even while it was fading out on the companion: it is out again, seen, and the page shows its place empty.
    let _ = app.emit_to(DROPPY, "overlay:droppy-shown", true);
    let _ = app.emit_to(MAIN, "overlay:droppy-shown", true);

    if let (Some(home), Ok(corner), Ok(size)) = (home, droppy.outer_position(), droppy.outer_size())
    {
        // Kept from before the screens changed, it may be off them now.
        let home = super::screens::fit(app, &droppy, (home.x, home.y));

        overlay.mover.go(
            (corner.x, corner.y),
            home,
            (size.width as i32, size.height as i32),
            None,
        );
    }
}

/// Read again for when the window is minimized or hidden next and can no longer say.
pub(super) fn window_moved(app: &AppHandle) {
    let _ = spot_on_desktop(app);
}

pub(super) fn out_of_main(app: &AppHandle) {
    let overlay = app.state::<Overlay>();

    overlay.handoff.fetch_add(1, Ordering::Relaxed);

    let Some(droppy) = app.get_webview_window(DROPPY) else {
        return;
    };
    let home = overlay
        .handed_from
        .lock()
        .ok()
        .and_then(|mut from| from.take())
        .or_else(|| droppy.outer_position().ok())
        .map(|home| {
            // Kept from before the screens changed, it may be off them now.
            let fitted = super::screens::fit(app, &droppy, (home.x, home.y));

            PhysicalPosition::new(fitted.0, fitted.1)
        });
    let start = match (
        overlay.pinned(),
        spot_on_desktop(app),
        body_offset(app, &droppy),
    ) {
        (false, Some(middle), Some(offset)) => Some(corner_for(middle, offset)),
        _ => None,
    };

    match (start, home, droppy.outer_size()) {
        (Some(start), Some(home), Ok(size)) => {
            overlay.mover.stop();
            let _ = droppy.set_position(PhysicalPosition::new(start.0, start.1));
            show_droppy(app, true);
            overlay.mover.go(
                start,
                (home.x, home.y),
                (size.width as i32, size.height as i32),
                None,
            );
        }
        // Nowhere to come out of (pinned, or the page showed no companion): it shows where it stood.
        (None, Some(home), _) => {
            overlay.mover.stop();
            let _ = droppy.set_position(home);
            show_droppy(app, true);
        }
        _ => show_droppy(app, true),
    }
}
