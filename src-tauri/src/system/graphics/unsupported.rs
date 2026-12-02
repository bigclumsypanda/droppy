//! Linux: the CPU from `/proc`, NVIDIA's cards as its driver lists them (CUDA is what the speech engines use
//! there).

use super::{threads, unique_keys, Cpu, Gpu, Graphics, Hardware, Vendor};

pub struct Unsupported;

impl Graphics for Unsupported {
    fn hardware(&self) -> Hardware {
        let mut cards = nvidia_cards();
        unique_keys(&mut cards);

        Hardware {
            cpu: Cpu {
                name: field("/proc/cpuinfo", "model name").unwrap_or_else(|| "CPU".into()),
                threads: threads(),
                memory_mb: field("/proc/meminfo", "MemTotal")
                    .and_then(|total| total.split_whitespace().next()?.parse::<u64>().ok())
                    .map_or(0, |kilobytes| kilobytes / 1024),
            },
            cards,
        }
    }
}

fn field(file: &str, name: &str) -> Option<String> {
    std::fs::read_to_string(file)
        .ok()?
        .lines()
        .find(|line| line.starts_with(name))
        .and_then(|line| line.split_once(':'))
        .map(|(_, value)| value.trim().to_string())
}

/// `/proc/driver/nvidia/gpus/<bus>/information`.
fn nvidia_cards() -> Vec<Gpu> {
    let Ok(entries) = std::fs::read_dir("/proc/driver/nvidia/gpus") else {
        return Vec::new();
    };

    entries
        .flatten()
        .filter_map(|entry| {
            let information = entry.path().join("information");
            let name = field(information.to_str()?, "Model")?;

            Some(Gpu {
                key: "nvidia".into(),
                name,
                vendor: Vendor::Nvidia,
                memory_mb: 0,
                integrated: false,
                adapter: None,
            })
        })
        .collect()
}
