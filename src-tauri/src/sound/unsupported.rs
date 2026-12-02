//! Linux: observer mode goes on without the computer's sound and tells the agent so.

/// Never made here: `start` always refuses.
pub enum Capture {}

impl Capture {
    pub fn own_voice_excluded(&self) -> bool {
        match *self {}
    }
}

// Dropping a capture is how hearing stops (`commands::sound`), as on the systems that have one.
impl Drop for Capture {
    fn drop(&mut self) {
        match *self {}
    }
}

pub fn start(_deliver: super::Deliver) -> Result<Capture, String> {
    Err("hearing the computer's sound is not available on this system yet".into())
}
