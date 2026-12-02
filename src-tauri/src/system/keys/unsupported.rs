use std::sync::mpsc::Sender;

use super::{KeyEvent, KeyWatch};

pub struct Unsupported;

impl KeyWatch for Unsupported {
    fn start(&mut self, _heard: Sender<KeyEvent>) -> Result<(), String> {
        Err("knocking is not supported on this system yet; use a shortcut".into())
    }

    fn stop(&mut self) {}
}
