//! What the rest of the app hears from the hands. Set once at startup.

use std::sync::OnceLock;

use super::sketch::Mark;
use super::Bounds;
use crate::overlay::Clutter;

pub struct Hooks {
    pub pointer: Box<dyn Fn((i32, i32)) + Send + Sync>,
    pub highlight: Box<dyn Fn(Bounds) + Send + Sync>,
    pub own_escape: Box<dyn Fn() + Send + Sync>,
    pub heading: Box<dyn Fn((i32, i32), Bounds) + Send + Sync>,
    /// The menus and popups in front of the settled window, and how busy its picture looks.
    pub settled: Box<dyn Fn(Vec<Bounds>, Option<Clutter>) + Send + Sync>,
    /// A button goes down (true) or up (false): Droppy's window lets clicks through meanwhile.
    pub pass_clicks: Box<dyn Fn(bool) + Send + Sync>,
    /// None wipes them.
    pub marks: Box<dyn Fn(Vec<Mark>) + Send + Sync>,
    /// Start (true) or end (false) of a piece of work: input meanwhile is the hands'.
    pub busy: Box<dyn Fn(bool) + Send + Sync>,
    /// None: its window went.
    pub target: Box<dyn Fn(Option<u32>) + Send + Sync>,
}

static HOOKS: OnceLock<Hooks> = OnceLock::new();

pub fn install(hooks: Hooks) {
    let _ = HOOKS.set(hooks);
}

pub fn pointer_at(point: (i32, i32)) {
    if let Some(hooks) = HOOKS.get() {
        (hooks.pointer)(point);
    }
}

pub fn highlight(bounds: Bounds) {
    if let Some(hooks) = HOOKS.get() {
        (hooks.highlight)(bounds);
    }
}

pub fn heading(from: (i32, i32), target: Bounds) {
    if let Some(hooks) = HOOKS.get() {
        (hooks.heading)(from, target);
    }
}

pub fn settled(popups: Vec<Bounds>, clutter: Option<Clutter>) {
    if let Some(hooks) = HOOKS.get() {
        (hooks.settled)(popups, clutter);
    }
}

pub fn pass_clicks(on: bool) {
    if let Some(hooks) = HOOKS.get() {
        (hooks.pass_clicks)(on);
    }
}

pub fn marks(marks: Vec<Mark>) {
    if let Some(hooks) = HOOKS.get() {
        (hooks.marks)(marks);
    }
}

pub fn busy(on: bool) {
    if let Some(hooks) = HOOKS.get() {
        (hooks.busy)(on);
    }
}

pub fn target(process: Option<u32>) {
    if let Some(hooks) = HOOKS.get() {
        (hooks.target)(process);
    }
}

pub fn own_escape() {
    if let Some(hooks) = HOOKS.get() {
        (hooks.own_escape)();
    }
}
