use std::sync::atomic::Ordering;

use tauri::{AppHandle, Emitter, LogicalSize, Manager, PhysicalPosition};

use super::placement::{self, Rect};
use super::{
    keep_on_screen, Clutter, DroppySettings, Overlay, DROPPY, DROPPY_SIZE, MAIN, SIZES,
    UNSEEN_CLUTTER,
};

/// Physical pixels; Droppy sets off before the pointer gets there.
pub fn heading(app: &AppHandle, from: (i32, i32), target: Rect) {
    if let Ok(mut plan) = app.state::<Overlay>().plan.lock() {
        plan.target = Some(target);
        plan.from = from;
        // A menu of the last step is gone or still there: the window, once settled, tells.
        plan.popups.clear();
    }

    place(app);
}

pub fn settled(app: &AppHandle, popups: Vec<Rect>, clutter: Option<Clutter>) {
    if let Ok(mut plan) = app.state::<Overlay>().plan.lock() {
        plan.popups = popups;

        if clutter.is_some() {
            plan.clutter = clutter;
        }
    }

    place(app);
}

/// Unless it is pinned or already well placed.
fn place(app: &AppHandle) {
    let overlay = app.state::<Overlay>();

    if !overlay.controlling() || overlay.pinned() {
        return;
    }

    let Some(droppy) = app.get_webview_window(DROPPY) else {
        return;
    };
    let (Ok(stands), Ok(size)) = (droppy.outer_position(), droppy.outer_size()) else {
        return;
    };
    // On its way somewhere, it is judged where it is going: a plan that keeps it there keeps that trip.
    let at = overlay
        .mover
        .goal()
        .map_or(stands, |(x, y)| PhysicalPosition::new(x, y));
    let Ok(mut plan) = overlay.plan.lock() else {
        return;
    };
    let Some(target) = plan.target else {
        return;
    };
    let (cx, cy) = target.center();
    let Ok(Some(monitor)) = app.monitor_from_point(f64::from(cx), f64::from(cy)) else {
        return;
    };
    let work = monitor.work_area();
    let scene = placement::Scene {
        target,
        pointer: plan.from,
        popups: &plan.popups,
        area: Rect::new(
            work.position.x,
            work.position.y,
            work.size.width as i32,
            work.size.height as i32,
        ),
        droppy: Rect::new(at.x, at.y, size.width as i32, size.height as i32),
        side: plan.side,
    };
    let clutter = plan.clutter.clone();
    let chosen = placement::choose(&scene, &|slot: Rect| {
        clutter
            .as_ref()
            .and_then(|map| map.under((slot.x, slot.y, slot.width, slot.height)))
            .unwrap_or(UNSEEN_CLUTTER)
    });

    plan.side = Some(chosen.side);

    if !chosen.stays {
        overlay.mover.go(
            (stands.x, stands.y),
            chosen.at,
            (size.width as i32, size.height as i32),
            Some(target.inflate(24)),
        );
    }
}

/// Nothing of the last session's plan carries over.
pub(super) fn forget_plan(app: &AppHandle) {
    if let Ok(mut plan) = app.state::<Overlay>().plan.lock() {
        *plan = super::Plan::default();
    }
}

/// So it never takes the agent's press.
pub fn pass_clicks(app: &AppHandle, on: bool) {
    super::hit::agent_presses(app, on);
}

/// Rather than staying wherever the work left it.
pub(super) fn slide_home(app: &AppHandle, home: PhysicalPosition<i32>) {
    let overlay = app.state::<Overlay>();
    let Some(droppy) = app.get_webview_window(DROPPY) else {
        return;
    };

    if overlay.pinned() {
        return;
    }

    // A place kept from before the screens changed may be off them now.
    let home = super::screens::fit(app, &droppy, (home.x, home.y));
    let home = PhysicalPosition::new(home.0, home.1);

    // Hidden, it is simply put back; shown, it travels there so the user sees where it went.
    match (
        droppy.is_visible().unwrap_or(false),
        droppy.outer_position(),
        droppy.outer_size(),
    ) {
        (true, Ok(from), Ok(size)) => overlay.mover.go(
            (from.x, from.y),
            (home.x, home.y),
            (size.width as i32, size.height as i32),
            None,
        ),
        _ => {
            overlay.mover.stop();
            let _ = droppy.set_position(home);
        }
    }
}

pub fn configure(app: &AppHandle, settings: DroppySettings) {
    apply(app, settings);
    let _ = app.emit_to(DROPPY, "overlay:droppy-settings", settings);
}

pub fn set_pinned(app: &AppHandle, pinned: bool) {
    let settings = DroppySettings {
        pinned,
        ..app.state::<Overlay>().settings()
    };

    configure(app, settings);
    let _ = app.emit_to(MAIN, "overlay:droppy-settings", settings);
}

pub fn set_size(app: &AppHandle, size: u16) {
    let settings = DroppySettings {
        size,
        ..app.state::<Overlay>().settings()
    };

    configure(app, settings);
    let _ = app.emit_to(MAIN, "overlay:droppy-settings", settings);
}

/// A new size keeps the bottom-right corner (where it stands) in place.
fn apply(app: &AppHandle, settings: DroppySettings) {
    let overlay = app.state::<Overlay>();
    let size = SIZES
        .iter()
        .map(|(percent, _)| *percent)
        .min_by_key(|percent| percent.abs_diff(settings.size))
        .unwrap_or(100);

    overlay.pinned.store(settings.pinned, Ordering::Relaxed);

    // Out of screenshots and recordings only when the user said so; the agent's own pictures follow the same rule.
    let unrecorded = !settings.recorded;

    if overlay.unrecorded.swap(unrecorded, Ordering::Relaxed) != unrecorded {
        super::out_of_captures(app, unrecorded);
    }

    if settings.pinned {
        overlay.mover.stop();
    }

    if overlay.size.swap(size, Ordering::Relaxed) == size {
        return;
    }

    let Some(droppy) = app.get_webview_window(DROPPY) else {
        return;
    };
    let (Ok(at), Ok(before)) = (droppy.outer_position(), droppy.outer_size()) else {
        return;
    };
    let scale = f64::from(size) / 100.0;

    let _ = droppy.set_size(LogicalSize::new(
        DROPPY_SIZE.0 * scale,
        DROPPY_SIZE.1 * scale,
    ));

    if let Ok(after) = droppy.outer_size() {
        let _ = droppy.set_position(PhysicalPosition::new(
            at.x + before.width as i32 - after.width as i32,
            at.y + before.height as i32 - after.height as i32,
        ));
    }

    keep_on_screen(app, &droppy);
}

pub fn droppy_settings(app: &AppHandle) -> DroppySettings {
    app.state::<Overlay>().settings()
}
