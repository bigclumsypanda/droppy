//! Each part is a trait with one implementation per system; a system without one gets `unsupported`, which says so
//! instead of failing to build.

pub mod buttons;
pub mod foreground;
pub mod graphics;
pub mod input;
pub mod keys;
pub mod login;
pub mod pages;
pub mod permissions;
pub mod search_path;
pub mod window_menu;
