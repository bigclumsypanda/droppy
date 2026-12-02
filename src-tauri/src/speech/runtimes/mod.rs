pub mod backends;
pub mod choice;
pub mod costs;
pub mod files;
pub mod placements;

use serde::Serialize;

use crate::system::graphics::{Gpu, Hardware, Vendor};

#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum Backend {
    /// Inside the app (sherpa-onnx's CPU build).
    Cpu,
    /// In an engine process (candle, PyTorch).
    Cuda,
    /// In the DirectML engine (sherpa-onnx on ONNX Runtime).
    DirectMl,
    /// In an engine process (candle, PyTorch's MPS).
    Metal,
}

impl Backend {
    pub fn key(self) -> &'static str {
        match self {
            Self::Cpu => "cpu",
            Self::Cuda => "cuda",
            Self::DirectMl => "directml",
            Self::Metal => "metal",
        }
    }

    fn of_key(key: &str) -> Option<Self> {
        [Self::Cpu, Self::Cuda, Self::DirectMl, Self::Metal]
            .into_iter()
            .find(|backend| backend.key() == key)
    }
}

#[derive(Debug, Clone)]
pub struct Runtime {
    pub backend: Backend,
    /// `None` for the CPU.
    pub card: Option<Gpu>,
}

impl Runtime {
    pub fn cpu() -> Self {
        Self {
            backend: Backend::Cpu,
            card: None,
        }
    }

    /// `cpu`, or the backend and the card's key: `directml:1002-744c`.
    pub fn id(&self) -> String {
        match &self.card {
            None => Backend::Cpu.key().to_string(),
            Some(card) => format!("{}:{}", self.backend.key(), card.key),
        }
    }

    pub fn device(&self) -> &str {
        self.card.as_ref().map_or("cpu", |card| card.key.as_str())
    }

    /// Its DXGI adapter index.
    pub fn adapter(&self) -> Option<u32> {
        self.card.as_ref().and_then(|card| card.adapter)
    }
}

pub fn parse_id(id: &str) -> Option<(Backend, &str)> {
    match id.split_once(':') {
        Some((backend, device)) => Some((Backend::of_key(backend)?, device)),
        None => (id == Backend::Cpu.key()).then_some((Backend::Cpu, "cpu")),
    }
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct RuntimeInfo {
    pub id: String,
    pub backend: Backend,
    pub device: String,
    /// `None` for the CPU.
    pub vendor: Option<Vendor>,
    /// Built into the CPU.
    pub integrated: bool,
    /// `CUDA`; `None` for the CPU.
    pub api: Option<&'static str>,
    /// Megabytes.
    pub memory_mb: u32,
    pub video_memory_mb: u32,
    /// Megabytes still to download to run here.
    pub download_mb: u32,
    /// Its engine is on this computer (built, shipped or set up).
    pub ready: bool,
}

pub fn device_name(runtime: &Runtime, hardware: &Hardware) -> String {
    runtime
        .card
        .as_ref()
        .map_or_else(|| hardware.cpu.name.clone(), |card| card.name.clone())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_runtime_id_names_its_backend_and_its_card() {
        assert_eq!(Runtime::cpu().id(), "cpu");
        assert_eq!(parse_id("cpu"), Some((Backend::Cpu, "cpu")));
        assert_eq!(
            parse_id("directml:1002-744c"),
            Some((Backend::DirectMl, "1002-744c"))
        );
        assert_eq!(
            parse_id("cuda:10de-2702-2"),
            Some((Backend::Cuda, "10de-2702-2"))
        );
        assert_eq!(parse_id("vulkan:1002-744c"), None);
        assert_eq!(parse_id("auto"), None);
    }
}
