//! Megabytes. Measured where a number says so (working set and dedicated video memory after one phrase or sentence,
//! a Ryzen 7 9700X and an RTX 4080 SUPER, December 2026); the rest is reckoned from the model's files.

use super::Backend;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct Memory {
    pub memory_mb: u32,
    pub video_memory_mb: u32,
}

const fn on_cpu(memory_mb: u32) -> Memory {
    Memory {
        memory_mb,
        video_memory_mb: 0,
    }
}

const fn on_card(memory_mb: u32, video_memory_mb: u32) -> Memory {
    Memory {
        memory_mb,
        video_memory_mb,
    }
}

/// `None` for a pair that does not run.
pub fn memory(id: &str, backend: Backend) -> Option<Memory> {
    let memory = match (id, backend) {
        // Measured.
        ("supertonic-3", Backend::Cpu) => on_cpu(250),
        ("supertonic-3", Backend::DirectMl) => on_card(410, 460),
        ("parakeet-v3", Backend::Cpu) => on_cpu(780),
        ("parakeet-v3", Backend::DirectMl) => on_card(430, 910),
        ("whisper-turbo", Backend::Cpu) => on_cpu(1430),
        ("whisper-turbo", Backend::DirectMl) => on_card(890, 3650),
        // Reckoned from their files.
        ("whisper-small", Backend::Cpu) => on_cpu(900),
        ("whisper-small", Backend::DirectMl) => on_card(500, 1300),
        ("whisper-base", Backend::Cpu) => on_cpu(400),
        ("whisper-base", Backend::DirectMl) => on_card(300, 450),
        ("whisper-tiny", Backend::Cpu) => on_cpu(250),
        ("whisper-tiny", Backend::DirectMl) => on_card(250, 250),
        // The GPU ear and OmniVoice, as their titles have long said (about 4 and 7.5 GB; OmniVoice 2.3 GB).
        ("whisper-turbo-gpu", Backend::Cuda | Backend::Metal) => on_card(600, 4000),
        ("whisper-large-v3-gpu", Backend::Cuda | Backend::Metal) => on_card(700, 7500),
        ("omnivoice", Backend::Cuda | Backend::Metal) => on_card(1500, 2300),
        ("silero-vad", Backend::Cpu) => on_cpu(20),
        ("qwen3-titles", Backend::Cpu) => on_cpu(550),
        _ => return None,
    };

    Some(memory)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::speech::catalog::SPEECH_MODELS;
    use crate::speech::runtimes::placements;

    #[test]
    fn every_model_says_what_it_takes_wherever_it_runs() {
        for entry in SPEECH_MODELS {
            for backend in placements::backends(entry.family) {
                // The ear and OmniVoice run on CUDA or Metal, never on both on one system; either has a number.
                assert!(
                    memory(entry.id, *backend).is_some(),
                    "{} on {backend:?}",
                    entry.id
                );
            }
        }
    }
}
