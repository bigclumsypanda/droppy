//! The automatic choice: CUDA or Metal first, then a card of its own through DirectML when its memory holds the model
//! with room to spare, else the CPU. A card built into the CPU is never taken by itself (a Ryzen 7
//! 9700X's Radeon ran four to nine times slower than the CPU), nor a place whose engine is missing or that
//! would first download files.

use std::path::PathBuf;
use std::sync::Mutex;

use serde::{Deserialize, Serialize};

use super::{Backend, Runtime};

pub const AUTO: &str = "auto";

/// Kept free beside a model before a card is taken by itself.
const SPARE_VIDEO_MB: u64 = 512;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum Part {
    Recognizer,
    Voice,
}

/// `auto`, or a runtime id.
#[derive(Debug, Clone, PartialEq, Eq, Deserialize, Serialize)]
#[serde(rename_all = "camelCase", default)]
pub struct Choices {
    pub recognizer: String,
    pub voice: String,
}

impl Default for Choices {
    fn default() -> Self {
        Self {
            recognizer: AUTO.into(),
            voice: AUTO.into(),
        }
    }
}

impl Choices {
    pub fn of(&self, part: Part) -> &str {
        match part {
            Part::Recognizer => &self.recognizer,
            Part::Voice => &self.voice,
        }
    }
}

pub struct ChoiceStore {
    file: Option<PathBuf>,
    choices: Mutex<Choices>,
}

impl ChoiceStore {
    pub fn new(file: Option<PathBuf>) -> Self {
        let choices = file
            .as_ref()
            .and_then(|file| std::fs::read(file).ok())
            .and_then(|bytes| serde_json::from_slice(&bytes).ok())
            .unwrap_or_default();

        Self {
            file,
            choices: Mutex::new(choices),
        }
    }

    pub fn current(&self) -> Choices {
        self.choices
            .lock()
            .map(|choices| choices.clone())
            .unwrap_or_default()
    }

    /// Answers whether it changed.
    pub fn set(&self, part: Part, runtime: &str) -> bool {
        let Ok(mut choices) = self.choices.lock() else {
            return false;
        };
        let slot = match part {
            Part::Recognizer => &mut choices.recognizer,
            Part::Voice => &mut choices.voice,
        };

        if slot == runtime {
            return false;
        }

        *slot = runtime.to_string();

        if let (Some(file), Ok(bytes)) = (&self.file, serde_json::to_vec(&*choices)) {
            let _ = std::fs::write(file, bytes);
        }

        true
    }
}

pub struct Candidate<'a> {
    pub runtime: &'a Runtime,
    /// It runs as it is: its engine is here and its files are downloaded.
    pub usable: bool,
    pub video_memory_mb: u32,
}

/// That place, else the same device through another backend (a card chosen for Parakeet's DirectML is the card the
/// GPU ear's CUDA runs on), else the automatic one.
pub fn resolve<'a, 'b>(candidates: &'b [Candidate<'a>], chosen: &str) -> Option<&'b Candidate<'a>> {
    if chosen != AUTO {
        if let Some(exact) = candidates
            .iter()
            .find(|candidate| candidate.runtime.id() == chosen)
        {
            return Some(exact);
        }

        let device = super::parse_id(chosen).map(|(_, device)| device);

        if let Some(same) = candidates
            .iter()
            .find(|candidate| device == Some(candidate.runtime.device()))
        {
            return Some(same);
        }
    }

    automatic(candidates)
}

/// When none runs as it is, the first (its load tells what is missing).
fn automatic<'a, 'b>(candidates: &'b [Candidate<'a>]) -> Option<&'b Candidate<'a>> {
    candidates
        .iter()
        .filter(|candidate| candidate.usable)
        .map(|candidate| (score(candidate), candidate))
        .filter(|(score, _)| *score > 0)
        .fold(
            None::<(u8, &Candidate<'a>)>,
            |best, (score, candidate)| match best {
                Some((top, _)) if top >= score => best,
                _ => Some((score, candidate)),
            },
        )
        .map(|(_, candidate)| candidate)
        .or_else(|| candidates.iter().find(|candidate| candidate.usable))
        .or_else(|| candidates.first())
}

/// 0 is never taken by itself.
fn score(candidate: &Candidate<'_>) -> u8 {
    let Some(card) = &candidate.runtime.card else {
        return 1;
    };

    match candidate.runtime.backend {
        Backend::Cuda | Backend::Metal => 3,
        Backend::DirectMl
            if !card.integrated
                && card.memory_mb >= u64::from(candidate.video_memory_mb) + SPARE_VIDEO_MB =>
        {
            2
        }
        Backend::DirectMl | Backend::Cpu => 0,
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::system::graphics::{Gpu, Vendor};

    fn on(backend: Backend, key: &str, integrated: bool, memory_mb: u64) -> Runtime {
        Runtime {
            backend,
            card: Some(Gpu {
                key: key.into(),
                name: key.into(),
                vendor: Vendor::Amd,
                memory_mb,
                integrated,
                adapter: Some(0),
            }),
        }
    }

    fn candidates(runtimes: &[Runtime]) -> Vec<Candidate<'_>> {
        runtimes
            .iter()
            .map(|runtime| Candidate {
                runtime,
                usable: true,
                video_memory_mb: 900,
            })
            .collect()
    }

    fn picked(runtimes: &[Runtime], chosen: &str) -> String {
        resolve(&candidates(runtimes), chosen)
            .map(|candidate| candidate.runtime.id())
            .unwrap_or_default()
    }

    #[test]
    fn a_card_of_its_own_is_taken_and_one_inside_the_cpu_is_not() {
        let discrete = [
            Runtime::cpu(),
            on(Backend::DirectMl, "1002-744c", false, 16_000),
        ];
        let built_in = [
            Runtime::cpu(),
            on(Backend::DirectMl, "1002-13c0", true, 16_000),
        ];
        let small = [
            Runtime::cpu(),
            on(Backend::DirectMl, "1002-6939", false, 1_024),
        ];

        assert_eq!(picked(&discrete, AUTO), "directml:1002-744c");
        assert_eq!(picked(&built_in, AUTO), "cpu");
        assert_eq!(picked(&small, AUTO), "cpu");
    }

    #[test]
    fn the_users_card_is_kept_across_backends_and_an_unknown_choice_falls_to_auto() {
        let ear = [on(Backend::Cuda, "10de-2702", false, 16_000)];
        let onnx = [
            Runtime::cpu(),
            on(Backend::DirectMl, "10de-2702", false, 16_000),
            on(Backend::DirectMl, "1002-13c0", true, 8_000),
        ];

        assert_eq!(picked(&onnx, "directml:1002-13c0"), "directml:1002-13c0");
        assert_eq!(picked(&onnx, "cpu"), "cpu");
        assert_eq!(picked(&ear, "directml:10de-2702"), "cuda:10de-2702");
        assert_eq!(picked(&ear, "cpu"), "cuda:10de-2702");
        assert_eq!(picked(&onnx, "metal:apple"), "directml:10de-2702");
    }

    #[test]
    fn a_place_that_would_download_or_has_no_engine_is_not_taken_by_itself() {
        let runtimes = [
            Runtime::cpu(),
            on(Backend::DirectMl, "1002-744c", false, 16_000),
        ];
        let mut weighed = candidates(&runtimes);
        weighed[1].usable = false;

        assert_eq!(
            resolve(&weighed, AUTO).map(|candidate| candidate.runtime.id()),
            Some("cpu".into())
        );
        // Chosen by the user, it is used: its load says what it misses.
        assert_eq!(
            resolve(&weighed, "directml:1002-744c").map(|candidate| candidate.runtime.id()),
            Some("directml:1002-744c".into())
        );
    }

    #[test]
    fn choices_are_kept_in_their_file() {
        let file =
            std::env::temp_dir().join(format!("droppy-runtimes-{}.json", std::process::id()));
        let _ = std::fs::remove_file(&file);
        let store = ChoiceStore::new(Some(file.clone()));

        assert_eq!(store.current(), Choices::default());
        assert!(store.set(Part::Voice, "directml:1002-744c"));
        assert!(!store.set(Part::Voice, "directml:1002-744c"));

        let again = ChoiceStore::new(Some(file.clone()));
        assert_eq!(again.current().of(Part::Voice), "directml:1002-744c");
        assert_eq!(again.current().of(Part::Recognizer), AUTO);
        let _ = std::fs::remove_file(file);
    }
}
