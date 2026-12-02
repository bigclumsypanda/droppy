//! The system's sound output for observer mode, as 16 kHz mono samples. Where the system can, Droppy's own voice (its
//! process and the webview's below it) is left out.

#[cfg(target_os = "windows")]
mod windows;

#[cfg(target_os = "windows")]
pub use self::windows::{start, Capture};

#[cfg(target_os = "macos")]
mod macos;

#[cfg(target_os = "macos")]
pub use self::macos::{start, Capture};

#[cfg(not(any(target_os = "windows", target_os = "macos")))]
mod unsupported;

#[cfg(not(any(target_os = "windows", target_os = "macos")))]
pub use self::unsupported::{start, Capture};

#[cfg(any(target_os = "windows", target_os = "macos", test))]
pub const SAMPLE_RATE: u32 = 16_000;

/// 16 kHz mono, on the capture's own thread.
pub type Deliver = Box<dyn FnMut(&[f32]) + Send>;

/// Channels averaged, rate changed by linear interpolation, carried over between packets so no seam is heard.
#[cfg(any(target_os = "windows", target_os = "macos", test))]
pub struct Mono16k {
    channels: usize,
    step: f64,
    /// Mono frames not yet passed over.
    pending: Vec<f32>,
    /// Where the next output sample falls in `pending`.
    at: f64,
}

#[cfg(any(target_os = "windows", target_os = "macos", test))]
impl Mono16k {
    pub fn new(rate: u32, channels: u16) -> Self {
        Self {
            channels: usize::from(channels.max(1)),
            step: f64::from(rate.max(1)) / f64::from(SAMPLE_RATE),
            pending: Vec::new(),
            at: 0.0,
        }
    }

    pub fn convert(&mut self, interleaved: &[f32]) -> Vec<f32> {
        self.pending.extend(
            interleaved
                .chunks(self.channels)
                .map(|frame| frame.iter().sum::<f32>() / frame.len() as f32),
        );
        let mut out = Vec::new();

        while self.at + 1.0 < self.pending.len() as f64 {
            let index = self.at.floor() as usize;
            let fraction = (self.at - self.at.floor()) as f32;
            let (before, after) = (self.pending[index], self.pending[index + 1]);

            out.push(before + (after - before) * fraction);
            self.at += self.step;
        }

        let used = (self.at.floor() as usize).min(self.pending.len());
        self.pending.drain(..used);
        self.at -= used as f64;

        out
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn stereo_48k_becomes_a_third_as_many_mono_samples() {
        let mut converter = Mono16k::new(48_000, 2);
        let mut total = 0;

        for _ in 0..100 {
            total += converter.convert(&[0.5; 960]).len();
        }

        // 100 packets of 480 frames at 48 kHz are one second: 16 000 samples, give or take one.
        assert!((15_999..=16_001).contains(&total), "{total}");
    }

    #[test]
    fn the_channels_are_averaged() {
        let mut converter = Mono16k::new(16_000, 2);
        let out = converter.convert(&[1.0, 0.0, 1.0, 0.0, 1.0, 0.0]);

        assert!(
            out.iter().all(|sample| (sample - 0.5).abs() < 1e-6),
            "{out:?}"
        );
    }
}
