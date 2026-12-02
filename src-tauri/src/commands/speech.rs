//! Audio never travels as JSON: samples come as a raw little-endian `f32` body; speech goes back over a channel in
//! raw parts (a flag byte, a little-endian `u32` sample rate, `f32` samples). Model work runs on blocking threads.

use serde::{Deserialize, Serialize};
use tauri::ipc::{Channel, InvokeBody, InvokeResponseBody, Request};
use tauri::{AppHandle, Emitter, Manager, State};

use crate::security::error::CommandError;
use crate::speech::catalog::{
    self, SpeechModelFamily, SpeechModelKind, VoiceGender, SPEECH_MODELS,
};
use crate::speech::engine_setup::{self, SetupStep};
use crate::speech::installer::{self, InstallProgress};
use crate::speech::listener::ListenUpdate;
use crate::speech::places;
use crate::speech::runtimes::choice::{self as runtime_choice, Part};
use crate::speech::runtimes::{files, parse_id, placements, Backend, RuntimeInfo};
use crate::speech::state::SpeechState;
use crate::speech::voices::{Speech, PITCH_RANGE};
use crate::system::graphics::Hardware;

pub const INSTALL_PROGRESS_EVENT: &str = "speech://install-progress";
pub const ENGINE_SETUP_EVENT: &str = "speech://engine-setup";

/// A raw request's listening session, or its recognizer and expected language.
const SESSION_HEADER: &str = "x-listen-session";
const MODEL_HEADER: &str = "x-speech-model";
const LANGUAGE_HEADER: &str = "x-speech-language";

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SpeechModelInfo {
    id: &'static str,
    kind: SpeechModelKind,
    title: &'static str,
    languages: &'static [&'static str],
    size_mb: u32,
    installed: bool,
    language_choice: bool,
    /// The engine for where it runs now is not on this computer.
    engine_missing: bool,
    engine_setup: bool,
    /// Only on a GPU, in an engine of its own (OmniVoice, the Whisper ear).
    gpu: bool,
    runtimes: Vec<RuntimeInfo>,
    /// The user's choice for its part, or the automatic one.
    runtime: Option<String>,
    paced: bool,
    voices: Vec<SpeechVoiceInfo>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SpeechVoiceInfo {
    id: String,
    name: &'static str,
    gender: VoiceGender,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
struct InstallProgressEvent {
    id: String,
    #[serde(flatten)]
    progress: InstallProgress,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct ModelRequest {
    id: String,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct SpeakRequest {
    voice_id: String,
    text: String,
    /// A BCP 47 subtag.
    language: String,
    #[serde(default = "normal_speed")]
    speed: f32,
    /// Voices without feelings ignore it.
    #[serde(default)]
    emotion: Option<String>,
    /// A voice effect's pitch on top of the voice's own; 1 leaves it.
    #[serde(default = "normal_pitch")]
    pitch: f32,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct VoiceRequest {
    voice_id: String,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct ListenStartRequest {
    id: String,
    /// Absent or `auto`: it detects.
    #[serde(default)]
    language: Option<String>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct ListenStopRequest {
    session: u64,
}

fn normal_speed() -> f32 {
    1.0
}

fn normal_pitch() -> f32 {
    1.0
}

/// A model that cannot run on this computer (OmniVoice and the GPU ear without NVIDIA) is left out unless installed.
#[tauri::command(rename = "speech.catalog")]
pub fn speech_catalog(state: State<'_, SpeechState>) -> Vec<SpeechModelInfo> {
    SPEECH_MODELS
        .iter()
        .filter_map(|entry| {
            let installed = state.folders.is_installed(entry.id);
            let runtimes = state.places.infos(entry, &state.folders);

            if runtimes.is_empty() && !installed {
                return None;
            }

            let runtime = state.places.resolve(entry, &state.folders);
            let engine = runtime
                .as_ref()
                .and_then(|runtime| places::engine_for(entry.family, runtime.backend));

            Some((entry, installed, runtimes, runtime, engine))
        })
        .map(
            |(entry, installed, runtimes, runtime, engine)| SpeechModelInfo {
                id: entry.id,
                kind: entry.kind,
                title: entry.title,
                languages: entry.languages,
                size_mb: entry.size_mb,
                installed,
                language_choice: entry.family.takes_language(),
                engine_missing: runtime
                    .as_ref()
                    .is_some_and(|runtime| !places::ready(entry.family, runtime.backend)),
                engine_setup: engine.is_some_and(engine_setup::can_set_up),
                gpu: !placements::backends(entry.family).contains(&Backend::Cpu),
                runtimes,
                runtime: runtime.map(|runtime| runtime.id()),
                // Every voice is made faster after it speaks (`stretch`).
                paced: matches!(
                    entry.family,
                    SpeechModelFamily::Supertonic | SpeechModelFamily::OmniVoice
                ),
                voices: entry
                    .voices
                    .iter()
                    .map(|voice| SpeechVoiceInfo {
                        id: catalog::voice_id(entry, voice),
                        name: voice.name,
                        gender: voice.gender,
                    })
                    .collect(),
            },
        )
        .collect()
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct RuntimeChoices {
    hardware: Hardware,
    recognizer: String,
    voice: String,
}

#[tauri::command(rename = "speech.runtimes")]
pub async fn speech_runtimes(app: AppHandle) -> Result<RuntimeChoices, CommandError> {
    tauri::async_runtime::spawn_blocking(move || {
        let state = app.state::<SpeechState>();
        let choices = state.places.choices();

        RuntimeChoices {
            hardware: state.places.hardware().clone(),
            recognizer: choices.recognizer,
            voice: choices.voice,
        }
    })
    .await
    .map_err(|error| CommandError::service(format!("the hardware could not be read: {error}")))
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct ChooseRuntimeRequest {
    part: Part,
    /// `auto`, or a runtime id (`directml:1002-744c`).
    runtime: String,
}

/// A model loaded elsewhere ends, and loads where it now runs on its next use.
#[tauri::command(rename = "speech.choose_runtime")]
pub async fn speech_choose_runtime(
    app: AppHandle,
    request: ChooseRuntimeRequest,
) -> Result<(), CommandError> {
    if request.runtime != runtime_choice::AUTO && parse_id(&request.runtime).is_none() {
        return Err(CommandError::service(format!(
            "{} is not a place a model runs",
            request.runtime
        )));
    }

    tauri::async_runtime::spawn_blocking(move || {
        app.state::<SpeechState>()
            .choose_runtime(request.part, &request.runtime);
    })
    .await
    .map_err(|error| CommandError::service(format!("the choice was not kept: {error}")))
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct RuntimeFilesRequest {
    id: String,
    runtime: String,
}

/// Downloads the files a model needs on another runtime (Whisper's full-precision files for DirectML).
#[tauri::command(rename = "speech.install_runtime")]
pub async fn speech_install_runtime(
    app: AppHandle,
    state: State<'_, SpeechState>,
    request: RuntimeFilesRequest,
) -> Result<(), CommandError> {
    let entry = catalog::find(&request.id)
        .ok_or_else(|| CommandError::service(format!("{} is not a known model", request.id)))?;
    let (backend, _) = parse_id(&request.runtime).ok_or_else(|| {
        CommandError::service(format!("{} is not a place a model runs", request.runtime))
    })?;
    let Some(runtime_files) = files::extra(entry.id, backend) else {
        return Ok(());
    };
    let id = entry.id.to_string();

    installer::install_runtime_files(&state.folders, entry, &runtime_files, |progress| {
        let _ = app.emit(
            INSTALL_PROGRESS_EVENT,
            InstallProgressEvent {
                id: id.clone(),
                progress,
            },
        );
    })
    .await
    .map_err(CommandError::service)
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
struct EngineSetupEvent {
    id: String,
    #[serde(flatten)]
    step: SetupStep,
}

#[tauri::command(rename = "speech.set_up_engine")]
pub async fn speech_set_up_engine(
    app: AppHandle,
    request: ModelRequest,
) -> Result<(), CommandError> {
    let entry = catalog::find(&request.id)
        .ok_or_else(|| CommandError::service(format!("{} is not a known model", request.id)))?;
    let runtime = app
        .state::<SpeechState>()
        .runtime(entry)
        .map_err(CommandError::service)?;
    let engine = places::engine_for(entry.family, runtime.backend).ok_or_else(|| {
        CommandError::service(format!("{} runs in no engine of its own", entry.id))
    })?;
    let id = entry.id.to_string();

    tauri::async_runtime::spawn_blocking(move || {
        engine_setup::set_up(engine, |step| {
            let _ = app.emit(
                ENGINE_SETUP_EVENT,
                EngineSetupEvent {
                    id: id.clone(),
                    step,
                },
            );
        })
    })
    .await
    .map_err(|error| CommandError::service(format!("the setup stopped: {error}")))?
    .map_err(CommandError::service)
}

#[tauri::command(rename = "speech.install")]
pub async fn speech_install(
    app: AppHandle,
    state: State<'_, SpeechState>,
    request: ModelRequest,
) -> Result<(), CommandError> {
    let entry = catalog::find(&request.id)
        .ok_or_else(|| CommandError::service(format!("{} is not a known model", request.id)))?;
    let id = entry.id.to_string();

    installer::install(&state.folders, entry, |progress| {
        let _ = app.emit(
            INSTALL_PROGRESS_EVENT,
            InstallProgressEvent {
                id: id.clone(),
                progress,
            },
        );
    })
    .await
    .map_err(CommandError::service)
}

#[tauri::command(rename = "speech.remove")]
pub fn speech_remove(
    state: State<'_, SpeechState>,
    request: ModelRequest,
) -> Result<(), CommandError> {
    catalog::find(&request.id)
        .ok_or_else(|| CommandError::service(format!("{} is not a known model", request.id)))?;
    state.unload(&request.id);
    state
        .folders
        .remove(&request.id)
        .map_err(|error| CommandError::service(format!("cannot remove {}: {error}", request.id)))
}

/// Audio goes to `on_part` as it is made; the last part (maybe empty) carries the "last" flag. A sentence the chosen
/// voice does not speak, or whose engine fails before any sound, is spoken by the in-app voice when installed.
#[tauri::command(rename = "speech.speak")]
pub async fn speech_speak(
    app: AppHandle,
    request: SpeakRequest,
    on_part: Channel<InvokeResponseBody>,
) -> Result<(), CommandError> {
    tauri::async_runtime::spawn_blocking(move || {
        let state = app.state::<SpeechState>();
        let result = speak_in_parts(&state, &request, &mut |audio, last| {
            let _ = on_part.send(InvokeResponseBody::Raw(part(audio, last)));
        });

        if result.is_ok() {
            let _ = on_part.send(InvokeResponseBody::Raw(part(&[], true)));
        }

        result
    })
    .await
    .map_err(|error| CommandError::service(format!("speech stopped: {error}")))?
    .map_err(CommandError::service)
}

/// Loaded ahead so the first sentence does not wait for it; ends another model on the GPU.
#[tauri::command(rename = "speech.prepare")]
pub async fn speech_prepare(app: AppHandle, request: VoiceRequest) -> Result<(), CommandError> {
    let (entry, voice) = catalog::voice_or_stand_in(&request.voice_id)
        .ok_or_else(|| CommandError::service(not_a_voice(&request.voice_id)))?;

    tauri::async_runtime::spawn_blocking(move || {
        app.state::<SpeechState>().prepare_voice(entry.id, voice)
    })
    .await
    .map_err(|error| CommandError::service(format!("the voice did not load: {error}")))?
    .map_err(CommandError::service)
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum SpeechPart {
    Voice,
    Recognizer,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct UnloadRequest {
    part: SpeechPart,
}

/// Their memory, on the GPU too, is given back.
#[tauri::command(rename = "speech.unload")]
pub async fn speech_unload(app: AppHandle, request: UnloadRequest) -> Result<(), CommandError> {
    tauri::async_runtime::spawn_blocking(move || {
        let state = app.state::<SpeechState>();

        match request.part {
            SpeechPart::Voice => state.unload_voices(),
            SpeechPart::Recognizer => state.unload_recognizers(),
        }
    })
    .await
    .map_err(|error| CommandError::service(format!("the speech models did not end: {error}")))
}

/// Loaded now so the first words do not wait for it.
#[tauri::command(rename = "speech.load_recognizer")]
pub async fn speech_load_recognizer(
    app: AppHandle,
    request: ListenStartRequest,
) -> Result<(), CommandError> {
    tauri::async_runtime::spawn_blocking(move || {
        app.state::<SpeechState>()
            .recognizer(&request.id, request.language.as_deref())
            .map(|_| ())
    })
    .await
    .map_err(|error| CommandError::service(format!("the recognizer did not load: {error}")))?
    .map_err(CommandError::service)
}

#[tauri::command(rename = "speech.stop_speaking")]
pub fn speech_stop_speaking(state: State<'_, SpeechState>) {
    state.stop_speaking();
}

fn speak_in_parts(
    state: &SpeechState,
    request: &SpeakRequest,
    on_part: &mut dyn FnMut(&[u8], bool),
) -> Result<(), String> {
    let (entry, chosen) = catalog::voice_or_stand_in(&request.voice_id)
        .ok_or_else(|| not_a_voice(&request.voice_id))?;
    let stand_in = catalog::fallback_voice_model()
        .filter(|fallback| fallback.id != entry.id && state.folders.is_installed(fallback.id))
        .and_then(|fallback| Some((fallback, catalog::stand_in(fallback, chosen)?)));
    let speaks_language = entry.languages.contains(&request.language.as_str());
    let (model, voice) = match stand_in {
        Some(other) if !speaks_language => other,
        _ => (entry, chosen),
    };
    let mut sounded = false;
    let spoken = say(state, model, voice, request, &mut |audio| {
        sounded = true;
        on_part(audio, false);
    });

    match (spoken, stand_in) {
        // The chosen engine failed before a sound: the sentence is still heard.
        (Err(reason), Some((fallback, voice))) if !sounded && model.id != fallback.id => {
            eprintln!(
                "[droppy] {} could not speak ({reason}); {} speaks instead",
                model.title, fallback.title
            );

            say(state, fallback, voice, request, &mut |audio| {
                on_part(audio, false)
            })
        }
        // Cut off mid-sentence: what was heard stands, the rest is lost.
        (Err(reason), _) if sounded => {
            eprintln!("[droppy] {} stopped mid-sentence: {reason}", model.title);

            Ok(())
        }
        (outcome, _) => outcome,
    }
}

fn say(
    state: &SpeechState,
    model: &'static catalog::SpeechModelEntry,
    voice: &'static catalog::SpeechVoice,
    request: &SpeakRequest,
    on_audio: &mut dyn FnMut(&[u8]),
) -> Result<(), String> {
    let speech = Speech {
        text: &request.text,
        voice,
        language: &request.language,
        speed: request.speed,
        emotion: request.emotion.as_deref(),
        pitch: request.pitch.clamp(PITCH_RANGE.0, PITCH_RANGE.1),
    };

    state
        .voice(model.id)?
        .speak(&speech, &mut |audio| on_audio(&audio))
}

/// A last flag byte, then the audio as the engine made it (a `u32` sample rate and `f32` samples).
fn part(audio: &[u8], last: bool) -> Vec<u8> {
    let mut bytes = Vec::with_capacity(1 + audio.len());
    bytes.push(u8::from(last));
    bytes.extend_from_slice(audio);

    bytes
}

fn not_a_voice(id: &str) -> String {
    format!("{id} is not a voice; choose one in Settings → Voice")
}

#[tauri::command(rename = "speech.listen_start")]
pub async fn speech_listen_start(
    state: State<'_, SpeechState>,
    request: ListenStartRequest,
) -> Result<u64, CommandError> {
    state
        .open_session(&request.id, request.language.as_deref())
        .map_err(CommandError::service)
}

/// 16 kHz mono samples.
#[tauri::command(rename = "speech.listen_feed")]
pub async fn speech_listen_feed(
    state: State<'_, SpeechState>,
    request: Request<'_>,
) -> Result<ListenUpdate, CommandError> {
    let number: u64 = header(&request, SESSION_HEADER)?
        .parse()
        .map_err(|_| CommandError::service("the listening session is not a number"))?;
    let samples = raw_samples(&request)?;
    let slot = state.session(number).map_err(CommandError::service)?;

    tauri::async_runtime::spawn_blocking(move || {
        let mut guard = slot
            .lock()
            .map_err(|_| "the listening session failed".to_string())?;
        let session = guard
            .as_mut()
            .ok_or_else(|| "the listening session has ended".to_string())?;

        Ok::<ListenUpdate, String>(session.feed(&samples))
    })
    .await
    .map_err(|error| CommandError::service(format!("listening stopped: {error}")))?
    .map_err(CommandError::service)
}

/// Answers the phrases it still recognized.
#[tauri::command(rename = "speech.listen_stop")]
pub async fn speech_listen_stop(
    state: State<'_, SpeechState>,
    request: ListenStopRequest,
) -> Result<Vec<String>, CommandError> {
    let Some(session) = state
        .close_session(request.session)
        .map_err(CommandError::service)?
    else {
        return Ok(Vec::new());
    };

    tauri::async_runtime::spawn_blocking(move || session.finish())
        .await
        .map_err(|error| CommandError::service(format!("listening stopped: {error}")))
}

/// 16 kHz mono samples, at once.
#[tauri::command(rename = "speech.transcribe")]
pub async fn speech_transcribe(
    state: State<'_, SpeechState>,
    request: Request<'_>,
) -> Result<String, CommandError> {
    let model = header(&request, MODEL_HEADER)?;
    let language = header(&request, LANGUAGE_HEADER).ok();
    let samples = raw_samples(&request)?;
    let recognizer = state
        .recognizer(&model, language.as_deref())
        .map_err(CommandError::service)?;

    tauri::async_runtime::spawn_blocking(move || recognizer.transcribe(&samples))
        .await
        .map_err(|error| CommandError::service(format!("recognition stopped: {error}")))
}

fn header(request: &Request<'_>, name: &str) -> Result<String, CommandError> {
    request
        .headers()
        .get(name)
        .and_then(|value| value.to_str().ok())
        .map(str::to_owned)
        .ok_or_else(|| CommandError::service(format!("the request needs the {name} header")))
}

fn raw_samples(request: &Request<'_>) -> Result<Vec<f32>, CommandError> {
    let InvokeBody::Raw(bytes) = request.body() else {
        return Err(CommandError::service(
            "audio comes as a raw body of f32 samples",
        ));
    };

    if bytes.len() % 4 != 0 {
        return Err(CommandError::service("audio must be whole f32 samples"));
    }

    Ok(bytes
        .chunks_exact(4)
        .map(|chunk| f32::from_le_bytes([chunk[0], chunk[1], chunk[2], chunk[3]]))
        .collect())
}
