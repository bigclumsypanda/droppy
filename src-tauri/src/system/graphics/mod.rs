//! A card by a maker the computer does not have is never offered: no AMD choice without an AMD card, no CUDA without
//! NVIDIA.

#[cfg(target_os = "macos")]
mod macos;
#[cfg(not(any(windows, target_os = "macos")))]
mod unsupported;
#[cfg(windows)]
mod windows;

use serde::Serialize;

/// The APIs a card runs models through follow its maker.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum Vendor {
    Nvidia,
    Amd,
    Intel,
    Apple,
    Other,
}

impl Vendor {
    /// `0x10de` is NVIDIA; what DXGI tells on Windows.
    #[cfg_attr(not(windows), allow(dead_code))]
    pub fn of_pci(id: u32) -> Self {
        match id {
            0x10de => Self::Nvidia,
            0x1002 | 0x1022 => Self::Amd,
            0x8086 => Self::Intel,
            0x106b => Self::Apple,
            _ => Self::Other,
        }
    }
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Cpu {
    pub name: String,
    pub threads: usize,
    /// Megabytes.
    pub memory_mb: u64,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Gpu {
    /// Maker and model (`10de-2702`, `apple`), so a saved choice keeps its card when the cards are listed in another
    /// order.
    pub key: String,
    pub name: String,
    pub vendor: Vendor,
    /// Megabytes; for a card sharing the computer's memory, the share it may take.
    pub memory_mb: u64,
    /// Shares the computer's memory and is mostly slower than the CPU at these models.
    pub integrated: bool,
    /// Its DXGI adapter index on Windows (what DirectML is told).
    #[serde(skip)]
    pub adapter: Option<u32>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Hardware {
    pub cpu: Cpu,
    pub cards: Vec<Gpu>,
}

pub trait Graphics: Send + Sync {
    fn hardware(&self) -> Hardware;
}

pub fn current() -> Box<dyn Graphics> {
    #[cfg(windows)]
    return Box::new(windows::WindowsGraphics);

    #[cfg(target_os = "macos")]
    return Box::new(macos::MacGraphics);

    #[cfg(not(any(windows, target_os = "macos")))]
    return Box::new(unsupported::Unsupported);
}

/// A second card of the same model gets `-2`, a third `-3`.
#[cfg_attr(target_os = "macos", allow(dead_code))]
pub fn unique_keys(cards: &mut [Gpu]) {
    let mut seen: Vec<String> = Vec::new();

    for card in cards.iter_mut() {
        let base = card.key.clone();
        let count = seen.iter().filter(|key| **key == base).count();
        seen.push(base.clone());

        if count > 0 {
            card.key = format!("{base}-{}", count + 1);
        }
    }
}

fn threads() -> usize {
    std::thread::available_parallelism().map_or(1, usize::from)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn card(key: &str) -> Gpu {
        Gpu {
            key: key.into(),
            name: key.into(),
            vendor: Vendor::Other,
            memory_mb: 0,
            integrated: false,
            adapter: None,
        }
    }

    #[test]
    fn two_cards_of_one_model_get_keys_of_their_own() {
        let mut cards = vec![card("10de-2702"), card("1002-13c0"), card("10de-2702")];
        unique_keys(&mut cards);

        let keys: Vec<&str> = cards.iter().map(|card| card.key.as_str()).collect();
        assert_eq!(keys, ["10de-2702", "1002-13c0", "10de-2702-2"]);
    }

    #[test]
    fn this_computer_has_a_cpu() {
        let hardware = current().hardware();

        assert!(hardware.cpu.threads >= 1);
        assert!(!hardware.cpu.name.is_empty());
    }
}
