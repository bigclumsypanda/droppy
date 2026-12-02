use std::collections::HashSet;
use std::path::PathBuf;
use std::sync::{Mutex, OnceLock};

use crate::system::graphics::{self, Hardware};

use super::catalog::{SpeechModelEntry, SpeechModelFamily, SpeechModelKind};
use super::ear_process::EAR_ENGINE;
use super::engine_process::{Engine, EngineProcess};
use super::installer::ModelFolders;
use super::onnx_process::ONNX_ENGINE;
use super::runtimes::choice::{self, Candidate, ChoiceStore, Choices, Part};
use super::runtimes::{backends, costs, files, placements, Backend, Runtime, RuntimeInfo};
use super::voice_process::OMNI_ENGINE;

pub struct Places {
    hardware: OnceLock<Hardware>,
    choices: ChoiceStore,
    /// Places a model failed to load on by the automatic choice (`parakeet-v3@directml:1002-744c`), not taken by
    /// it again in this run.
    set_aside: Mutex<HashSet<String>>,
}

impl Places {
    pub fn new(file: Option<PathBuf>) -> Self {
        Self {
            hardware: OnceLock::new(),
            choices: ChoiceStore::new(file),
            set_aside: Mutex::new(HashSet::new()),
        }
    }

    /// Read once.
    pub fn hardware(&self) -> &Hardware {
        self.hardware.get_or_init(|| graphics::current().hardware())
    }

    pub fn choices(&self) -> Choices {
        self.choices.current()
    }

    /// Answers whether it changed.
    pub fn choose(&self, part: Part, runtime: &str) -> bool {
        self.choices.set(part, runtime)
    }

    /// Its part is set to `auto`, or it has no part.
    pub fn automatic(&self, entry: &SpeechModelEntry) -> bool {
        part_of(entry).is_none_or(|part| self.choices().of(part) == choice::AUTO)
    }

    /// For this run: the model failed to load there.
    pub fn set_aside(&self, entry: &SpeechModelEntry, runtime: &Runtime) {
        if let Ok(mut set_aside) = self.set_aside.lock() {
            set_aside.insert(aside_key(entry, runtime));
        }
    }

    fn is_set_aside(&self, entry: &SpeechModelEntry, runtime: &Runtime) -> bool {
        self.set_aside
            .lock()
            .is_ok_and(|set_aside| set_aside.contains(&aside_key(entry, runtime)))
    }

    /// In the order they are offered.
    pub fn runtimes(&self, entry: &SpeechModelEntry) -> Vec<Runtime> {
        placements::backends(entry.family)
            .iter()
            .flat_map(|backend| backends::of(*backend).runtimes(self.hardware()))
            .collect()
    }

    pub fn resolve(&self, entry: &SpeechModelEntry, folders: &ModelFolders) -> Option<Runtime> {
        let runtimes = self.runtimes(entry);
        let candidates: Vec<Candidate<'_>> = runtimes
            .iter()
            .map(|runtime| Candidate {
                runtime,
                usable: ready(entry.family, runtime.backend)
                    && downloaded(entry, runtime.backend, folders)
                    && !self.is_set_aside(entry, runtime),
                video_memory_mb: costs::memory(entry.id, runtime.backend)
                    .map_or(0, |memory| memory.video_memory_mb),
            })
            .collect();
        let chosen = part_of(entry).map_or_else(
            || choice::AUTO.to_string(),
            |part| self.choices().of(part).to_string(),
        );

        choice::resolve(&candidates, &chosen).map(|candidate| candidate.runtime.clone())
    }

    pub fn infos(&self, entry: &SpeechModelEntry, folders: &ModelFolders) -> Vec<RuntimeInfo> {
        self.runtimes(entry)
            .iter()
            .map(|runtime| {
                let memory = costs::memory(entry.id, runtime.backend).unwrap_or(costs::Memory {
                    memory_mb: 0,
                    video_memory_mb: 0,
                });
                let block = backends::of(runtime.backend);

                RuntimeInfo {
                    id: runtime.id(),
                    backend: runtime.backend,
                    device: super::runtimes::device_name(runtime, self.hardware()),
                    vendor: runtime.card.as_ref().map(|card| card.vendor),
                    integrated: runtime.card.as_ref().is_some_and(|card| card.integrated),
                    api: block.api(),
                    memory_mb: memory.memory_mb,
                    video_memory_mb: memory.video_memory_mb,
                    download_mb: if downloaded(entry, runtime.backend, folders) {
                        0
                    } else {
                        files::extra(entry.id, runtime.backend).map_or(0, |files| files.size_mb)
                    },
                    ready: ready(entry.family, runtime.backend),
                }
            })
            .collect()
    }
}

fn aside_key(entry: &SpeechModelEntry, runtime: &Runtime) -> String {
    format!("{}@{}", entry.id, runtime.id())
}

pub fn part_of(entry: &SpeechModelEntry) -> Option<Part> {
    match entry.kind {
        SpeechModelKind::Recognizer => Some(Part::Recognizer),
        SpeechModelKind::Voice => Some(Part::Voice),
        SpeechModelKind::VoiceActivity | SpeechModelKind::Titles => None,
    }
}

/// `None` inside the app.
pub fn engine_for(family: SpeechModelFamily, backend: Backend) -> Option<&'static Engine> {
    match (family, backend) {
        (_, Backend::Cpu) => None,
        (SpeechModelFamily::WhisperEar, _) => Some(&EAR_ENGINE),
        (SpeechModelFamily::OmniVoice, _) => Some(&OMNI_ENGINE),
        (_, Backend::DirectMl) => Some(&ONNX_ENGINE),
        _ => None,
    }
}

pub fn ready(family: SpeechModelFamily, backend: Backend) -> bool {
    engine_for(family, backend).is_none_or(|engine| EngineProcess::command(engine).is_some())
}

/// True when it needs none.
pub fn downloaded(entry: &SpeechModelEntry, backend: Backend, folders: &ModelFolders) -> bool {
    files::extra(entry.id, backend).is_none_or(|files| {
        let folder = folders.model_dir(entry.id).join(files.folder);

        files
            .files
            .iter()
            .all(|file| folder.join(file.path).is_file())
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::speech::catalog;

    #[test]
    fn every_model_runs_somewhere_on_a_mac_and_the_cpu_models_everywhere() {
        let places = Places::new(None);
        let parakeet = catalog::find("parakeet-v3").unwrap();

        assert!(places
            .runtimes(parakeet)
            .iter()
            .any(|runtime| runtime.backend == Backend::Cpu));

        if cfg!(target_os = "macos") {
            let ear = catalog::find("whisper-turbo-gpu").unwrap();
            assert!(places
                .runtimes(ear)
                .iter()
                .all(|runtime| runtime.backend == Backend::Metal));
        }
    }

    #[test]
    fn a_place_set_aside_is_not_taken_by_the_automatic_choice_again() {
        let places = Places::new(None);
        let folders = ModelFolders::new(std::env::temp_dir().join("droppy-places-aside"));
        let supertonic = catalog::find("supertonic-3").unwrap();
        let first = places.resolve(supertonic, &folders).expect("it runs here");

        places.set_aside(supertonic, &first);
        let then = places
            .resolve(supertonic, &folders)
            .expect("it still runs here");

        if first.backend == Backend::Cpu {
            // Nothing else is usable: the CPU is the place even set aside.
            assert_eq!(then.id(), "cpu");
        } else {
            assert_ne!(then.id(), first.id());
        }

        assert!(places.automatic(supertonic));
    }

    #[test]
    fn the_voice_activity_detector_always_runs_on_the_cpu() {
        let places = Places::new(None);
        let folders = ModelFolders::new(std::env::temp_dir().join("droppy-places-none"));
        let vad = catalog::find(catalog::VAD_MODEL_ID).unwrap();

        assert_eq!(
            places.resolve(vad, &folders).map(|runtime| runtime.id()),
            Some("cpu".into())
        );
    }
}
