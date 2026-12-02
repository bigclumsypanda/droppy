use std::collections::HashMap;
use std::sync::atomic::{AtomicU64, Ordering};
use std::sync::{Arc, Mutex};

use sherpa_onnx::VoiceActivityDetector;

use super::catalog::{
    self, SpeechModelEntry, SpeechModelFamily, SpeechModelKind, SpeechVoice, VAD_MODEL_ID,
};
use super::engine_process::LoadReport;
use super::engines::voice_activity_detector;
use super::installer::ModelFolders;
use super::listener::ListenSession;
use super::loads::Loads;
use super::places::Places;
use super::recognizers::Recognizer;
use super::runtimes::choice::Part;
use super::runtimes::{Backend, Runtime};
use super::voices::Voice;

pub struct SpeechState {
    pub folders: ModelFolders,
    pub places: Places,
    /// By model: the runtime it was loaded on, and the voice.
    voices: Mutex<HashMap<String, (String, Arc<Voice>)>>,
    /// So two sentences asking for the same model load it once (a second copy would take its memory twice).
    voice_loading: Mutex<()>,
    /// The same for recognizers.
    recognizer_loading: Mutex<()>,
    /// Keyed by model, expected language and runtime (`whisper-turbo/ru@cpu`).
    recognizers: Mutex<HashMap<String, Arc<Recognizer>>>,
    sessions: Mutex<HashMap<u64, Arc<Mutex<Option<ListenSession>>>>>,
    next_session: AtomicU64,
    loads: Loads,
}

impl SpeechState {
    pub fn new(folders: ModelFolders, places: Places, loads: Loads) -> Self {
        Self {
            folders,
            places,
            loads,
            voices: Mutex::new(HashMap::new()),
            voice_loading: Mutex::new(()),
            recognizer_loading: Mutex::new(()),
            recognizers: Mutex::new(HashMap::new()),
            sessions: Mutex::new(HashMap::new()),
            next_session: AtomicU64::new(1),
        }
    }

    pub fn installed(
        &self,
        id: &str,
        kind: SpeechModelKind,
    ) -> Result<&'static SpeechModelEntry, String> {
        let entry = catalog::find(id)
            .filter(|entry| entry.kind == kind)
            .ok_or_else(|| format!("{id} is not a known {kind:?} model"))?;

        if !self.folders.is_installed(id) {
            return Err(format!(
                "{} is not installed; install it in Settings → Voice",
                entry.title
            ));
        }

        Ok(entry)
    }

    pub fn runtime(&self, entry: &SpeechModelEntry) -> Result<Runtime, String> {
        self.places
            .resolve(entry, &self.folders)
            .ok_or_else(|| format!("{} cannot run on this computer", entry.title))
    }

    /// A model loaded somewhere else ends; the next use loads it where it now runs.
    pub fn choose_runtime(&self, part: Part, runtime: &str) {
        if !self.places.choose(part, runtime) {
            return;
        }

        match part {
            Part::Voice => self.unload_voices(),
            Part::Recognizer => {
                if let Ok(mut recognizers) = self.recognizers.lock() {
                    recognizers.clear();
                }
            }
        }
    }

    /// A model on the GPU takes another's place there: two would not fit beside the language model.
    pub fn voice(&self, id: &str) -> Result<Arc<Voice>, String> {
        let entry = self.installed(id, SpeechModelKind::Voice)?;
        let runtime = self.runtime(entry)?;
        let place = runtime.id();

        if let Some(voice) = self.loaded_voice(id, &place)? {
            return Ok(voice);
        }

        let _loading = self.voice_loading.lock().map_err(poisoned)?;

        if let Some(voice) = self.loaded_voice(id, &place)? {
            return Ok(voice);
        }

        if entry.family == SpeechModelFamily::OmniVoice {
            self.release_gpu_voices(None)?;
        }

        let dir = self.folders.model_dir(id);
        let (runtime, voice) = self.load_where(entry, "voice", runtime, |runtime, report| {
            Voice::load(&dir, entry, runtime, report)
        })?;
        let voice = Arc::new(voice);
        self.voices
            .lock()
            .map_err(poisoned)?
            .insert(id.to_string(), (runtime.id(), Arc::clone(&voice)));

        Ok(voice)
    }

    /// A failed load on a card the automatic choice picked sets that card aside for the run and loads where the automatic
    /// choice comes to without it, so the user is never left without a voice or an ear. A place the user chose is kept:
    /// its failure is the answer.
    fn load_where<T>(
        &self,
        entry: &'static SpeechModelEntry,
        kind: &'static str,
        runtime: Runtime,
        load: impl Fn(&Runtime, LoadReport<'_>) -> Result<T, String>,
    ) -> Result<(Runtime, T), String> {
        match self
            .loads
            .run(entry, kind, &runtime, |report| load(&runtime, report))
        {
            Ok(loaded) => Ok((runtime, loaded)),
            Err(reason) if runtime.backend != Backend::Cpu && self.places.automatic(entry) => {
                eprintln!(
                    "[droppy] {} did not load on {}: {reason}; it runs elsewhere for this run",
                    entry.title,
                    runtime.id()
                );
                self.places.set_aside(entry, &runtime);
                let instead = self.runtime(entry)?;

                if instead.id() == runtime.id() {
                    return Err(reason);
                }

                let loaded = self
                    .loads
                    .run(entry, kind, &instead, |report| load(&instead, report))?;

                Ok((instead, loaded))
            }
            Err(reason) => Err(reason),
        }
    }

    /// Also ends any other model on the GPU.
    pub fn prepare_voice(&self, id: &str, voice: &SpeechVoice) -> Result<(), String> {
        self.release_gpu_voices(Some(id))?;
        self.voice(id)?.prepare(voice);

        Ok(())
    }

    /// Where the engine can stop mid-sentence.
    pub fn stop_speaking(&self) {
        if let Ok(voices) = self.voices.lock() {
            for (_, voice) in voices.values() {
                voice.cancel();
            }
        }
    }

    /// One whose engine stopped, or that runs elsewhere, is forgotten.
    fn loaded_voice(&self, id: &str, place: &str) -> Result<Option<Arc<Voice>>, String> {
        let mut voices = self.voices.lock().map_err(poisoned)?;

        if voices
            .get(id)
            .is_some_and(|(loaded, voice)| loaded != place || !voice.usable())
        {
            voices.remove(id);
        }

        Ok(voices.get(id).map(|(_, voice)| Arc::clone(voice)))
    }

    fn release_gpu_voices(&self, keep: Option<&str>) -> Result<(), String> {
        self.voices
            .lock()
            .map_err(poisoned)?
            .retain(|id, (_, voice)| !voice.on_gpu() || keep == Some(id.as_str()));

        Ok(())
    }

    /// `None` or `auto`: it detects.
    pub fn recognizer(&self, id: &str, language: Option<&str>) -> Result<Arc<Recognizer>, String> {
        let entry = self.installed(id, SpeechModelKind::Recognizer)?;
        let language = catalog::recognition_language(entry, language)?;
        let runtime = self.runtime(entry)?;
        let key = format!("{id}/{}@{}", language.unwrap_or("auto"), runtime.id());

        let _loading = self.recognizer_loading.lock().map_err(poisoned)?;

        {
            let mut loaded = self.recognizers.lock().map_err(poisoned)?;

            if let Some(recognizer) = loaded.get(&key).filter(|recognizer| recognizer.usable()) {
                return Ok(Arc::clone(recognizer));
            }

            // One recognizer at a time: the ear hears with one model in one language, and one the user
            // left would keep its memory for nothing (a Whisper model is gigabytes, on the CPU or the
            // GPU). The old one goes before the new one loads.
            loaded.clear();
        }

        let dir = self.folders.model_dir(id);
        let (runtime, recognizer) =
            self.load_where(entry, "recognizer", runtime, |runtime, report| {
                Recognizer::load(&dir, entry, language, runtime, report)
            })?;
        let recognizer = Arc::new(recognizer);
        let key = format!("{id}/{}@{}", language.unwrap_or("auto"), runtime.id());
        self.recognizers
            .lock()
            .map_err(poisoned)?
            .insert(key, Arc::clone(&recognizer));

        Ok(recognizer)
    }

    pub fn open_session(&self, id: &str, language: Option<&str>) -> Result<u64, String> {
        self.open(id, language, ListenSession::new)
    }

    /// With the recognizer loaded for the microphone (the computer's sound in observer mode).
    pub fn open_finals_session(&self, id: &str, language: Option<&str>) -> Result<u64, String> {
        self.open(id, language, ListenSession::finals_only)
    }

    /// The detector finds where each phrase of a recording begins and ends.
    pub fn hearing(
        &self,
        id: &str,
        language: Option<&str>,
    ) -> Result<(Arc<Recognizer>, VoiceActivityDetector), String> {
        let recognizer = self.recognizer(id, language)?;
        self.installed(VAD_MODEL_ID, SpeechModelKind::VoiceActivity)?;
        let detector = voice_activity_detector(&self.folders.model_dir(VAD_MODEL_ID))?;

        Ok((recognizer, detector))
    }

    fn open(
        &self,
        id: &str,
        language: Option<&str>,
        make: fn(Arc<Recognizer>, VoiceActivityDetector) -> ListenSession,
    ) -> Result<u64, String> {
        let recognizer = self.recognizer(id, language)?;
        self.installed(VAD_MODEL_ID, SpeechModelKind::VoiceActivity)?;
        let detector = voice_activity_detector(&self.folders.model_dir(VAD_MODEL_ID))?;
        let number = self.next_session.fetch_add(1, Ordering::Relaxed);
        let session = make(recognizer, detector);
        self.sessions
            .lock()
            .map_err(poisoned)?
            .insert(number, Arc::new(Mutex::new(Some(session))));

        Ok(number)
    }

    pub fn session(&self, number: u64) -> Result<Arc<Mutex<Option<ListenSession>>>, String> {
        self.sessions
            .lock()
            .map_err(poisoned)?
            .get(&number)
            .cloned()
            .ok_or_else(|| format!("listening session {number} has ended"))
    }

    /// Its last words are recognized by the caller.
    pub fn close_session(&self, number: u64) -> Result<Option<ListenSession>, String> {
        let Some(slot) = self.sessions.lock().map_err(poisoned)?.remove(&number) else {
            return Ok(None);
        };
        let session = slot.lock().map_err(poisoned)?.take();

        Ok(session)
    }

    /// An engine in its own process ends with it, giving its memory back (on the GPU too); the next sentence, or
    /// `prepare_voice`, loads one again.
    pub fn unload_voices(&self) {
        if let Ok(mut voices) = self.voices.lock() {
            voices.clear();
        }
    }

    /// Voice input is the microphone: the computer's sound heard in observer mode goes on, and the recognizer it holds
    /// stays loaded until it ends.
    pub fn unload_recognizers(&self) {
        if let Ok(mut sessions) = self.sessions.lock() {
            sessions.retain(|_, slot| {
                slot.lock()
                    .ok()
                    .and_then(|guard| guard.as_ref().map(|session| !session.is_microphone()))
                    .unwrap_or(false)
            });
        }

        if let Ok(mut recognizers) = self.recognizers.lock() {
            recognizers.retain(|_, recognizer| Arc::strong_count(recognizer) > 1);
        }
    }

    /// Before its folder goes.
    pub fn unload(&self, id: &str) {
        if let Ok(mut voices) = self.voices.lock() {
            voices.remove(id);
        }

        if let Ok(mut recognizers) = self.recognizers.lock() {
            recognizers.retain(|key, _| !key.starts_with(&format!("{id}/")));
        }
    }
}

fn poisoned<T>(_: std::sync::PoisonError<T>) -> String {
    "the speech service stopped after an earlier failure; restart Droppy".into()
}
