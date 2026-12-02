//! A backend reaches nothing where it does not run (CUDA without an NVIDIA card, DirectML outside Windows, Metal
//! outside a Mac), so what this computer cannot run is never offered.

use crate::system::graphics::{Hardware, Vendor};

use super::{Backend, Runtime};

pub trait ComputeBackend: Sync {
    /// `None` for the CPU.
    fn api(&self) -> Option<&'static str>;

    fn runtimes(&self, hardware: &Hardware) -> Vec<Runtime>;
}

pub fn of(backend: Backend) -> &'static dyn ComputeBackend {
    match backend {
        Backend::Cpu => &CpuBackend,
        Backend::Cuda => &CudaBackend,
        Backend::DirectMl => &DirectMlBackend,
        Backend::Metal => &MetalBackend,
    }
}

struct CpuBackend;

impl ComputeBackend for CpuBackend {
    fn api(&self) -> Option<&'static str> {
        None
    }

    fn runtimes(&self, _hardware: &Hardware) -> Vec<Runtime> {
        vec![Runtime::cpu()]
    }
}

/// The engines take CUDA's first device, so only the first NVIDIA card is offered: CUDA numbers the cards in an order
/// of its own.
struct CudaBackend;

impl ComputeBackend for CudaBackend {
    fn api(&self) -> Option<&'static str> {
        Some("CUDA")
    }

    fn runtimes(&self, hardware: &Hardware) -> Vec<Runtime> {
        if cfg!(target_os = "macos") {
            return Vec::new();
        }

        hardware
            .cards
            .iter()
            .find(|card| card.vendor == Vendor::Nvidia)
            .map(|card| Runtime {
                backend: Backend::Cuda,
                card: Some(card.clone()),
            })
            .into_iter()
            .collect()
    }
}

struct DirectMlBackend;

impl ComputeBackend for DirectMlBackend {
    fn api(&self) -> Option<&'static str> {
        Some("DirectML")
    }

    fn runtimes(&self, hardware: &Hardware) -> Vec<Runtime> {
        if !cfg!(windows) {
            return Vec::new();
        }

        hardware
            .cards
            .iter()
            .filter(|card| card.adapter.is_some())
            .map(|card| Runtime {
                backend: Backend::DirectMl,
                card: Some(card.clone()),
            })
            .collect()
    }
}

struct MetalBackend;

impl ComputeBackend for MetalBackend {
    fn api(&self) -> Option<&'static str> {
        Some("Metal")
    }

    fn runtimes(&self, hardware: &Hardware) -> Vec<Runtime> {
        if !cfg!(target_os = "macos") {
            return Vec::new();
        }

        hardware
            .cards
            .iter()
            .map(|card| Runtime {
                backend: Backend::Metal,
                card: Some(card.clone()),
            })
            .collect()
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::system::graphics::{Cpu, Gpu};

    fn hardware(cards: Vec<(Vendor, &str, Option<u32>)>) -> Hardware {
        Hardware {
            cpu: Cpu {
                name: "Test CPU".into(),
                threads: 8,
                memory_mb: 32_000,
            },
            cards: cards
                .into_iter()
                .map(|(vendor, key, adapter)| Gpu {
                    key: key.into(),
                    name: key.into(),
                    vendor,
                    memory_mb: 8_000,
                    integrated: false,
                    adapter,
                })
                .collect(),
        }
    }

    fn ids(backend: Backend, hardware: &Hardware) -> Vec<String> {
        of(backend)
            .runtimes(hardware)
            .iter()
            .map(Runtime::id)
            .collect()
    }

    #[test]
    fn a_computer_without_a_makers_card_is_offered_none_of_its_apis() {
        let amd_only = hardware(vec![(Vendor::Amd, "1002-744c", Some(0))]);

        assert!(ids(Backend::Cuda, &amd_only).is_empty());
        assert_eq!(ids(Backend::Cpu, &amd_only), ["cpu"]);

        if cfg!(windows) {
            assert_eq!(ids(Backend::DirectMl, &amd_only), ["directml:1002-744c"]);
        } else {
            assert!(ids(Backend::DirectMl, &amd_only).is_empty());
        }
    }

    #[test]
    fn cuda_runs_on_the_first_nvidia_card_and_directml_on_every_card() {
        let both = hardware(vec![
            (Vendor::Amd, "1002-13c0", Some(0)),
            (Vendor::Nvidia, "10de-2702", Some(1)),
            (Vendor::Nvidia, "10de-2702-2", Some(2)),
        ]);

        if cfg!(target_os = "macos") {
            assert!(ids(Backend::Cuda, &both).is_empty());
        } else {
            assert_eq!(ids(Backend::Cuda, &both), ["cuda:10de-2702"]);
        }

        if cfg!(windows) {
            assert_eq!(ids(Backend::DirectMl, &both).len(), 3);
        }
    }
}
