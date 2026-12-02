//! Capture and recognition run on two threads, so recognizing a phrase never makes the capture miss sound; only
//! finished phrases are recognized and silence is skipped.

use std::collections::HashMap;
use std::sync::{mpsc, Mutex};

use serde::{Deserialize, Serialize};
use tauri::ipc::Channel;
use tauri::{AppHandle, Manager, State};

use crate::security::error::CommandError;
use crate::sound::Capture;
use crate::speech::state::SpeechState;

#[derive(Default)]
pub struct SoundSessions(Mutex<HashMap<u64, Capture>>);

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SoundEvent {
    finals: Vec<String>,
    speaking: bool,
    ended: Option<String>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SoundStarted {
    session: u64,
    own_voice_excluded: bool,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct SoundStartRequest {
    id: String,
    #[serde(default)]
    language: Option<String>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct SoundSessionRequest {
    session: u64,
}

/// With the microphone's recognizer, already loaded; answers the session.
#[tauri::command(rename = "speech.sound_start")]
pub async fn speech_sound_start(
    app: AppHandle,
    sessions: State<'_, SoundSessions>,
    request: SoundStartRequest,
    on_event: Channel<SoundEvent>,
) -> Result<SoundStarted, CommandError> {
    // One hearing at a time: one left by a reloaded page stops first.
    let left: Vec<(u64, Capture)> = sessions
        .0
        .lock()
        .map_err(|_| CommandError::service("hearing the computer's sound failed"))?
        .drain()
        .collect();

    if !left.is_empty() {
        let closer = app.clone();
        tauri::async_runtime::spawn_blocking(move || {
            for (number, capture) in left {
                drop(capture);
                let _ = closer.state::<SpeechState>().close_session(number);
            }
        })
        .await
        .map_err(|error| CommandError::service(error.to_string()))?;
    }

    let opener = app.clone();
    let number = tauri::async_runtime::spawn_blocking(move || {
        opener
            .state::<SpeechState>()
            .open_finals_session(&request.id, request.language.as_deref())
    })
    .await
    .map_err(|error| CommandError::service(error.to_string()))?
    .map_err(CommandError::service)?;

    let (chunks, heard) = mpsc::channel::<Vec<f32>>();
    let capture = crate::sound::start(Box::new(move |samples: &[f32]| {
        let _ = chunks.send(samples.to_vec());
    }));

    let capture = match capture {
        Ok(capture) => capture,
        Err(error) => {
            let _ = app.state::<SpeechState>().close_session(number);
            return Err(CommandError::service(error));
        }
    };

    let own_voice_excluded = capture.own_voice_excluded();
    let worker = app.clone();
    std::thread::Builder::new()
        .name("droppy-computer-sound-ear".into())
        .spawn(move || recognize(&worker, number, &heard, &on_event))
        .map_err(|error| CommandError::service(error.to_string()))?;

    sessions
        .0
        .lock()
        .map_err(|_| CommandError::service("hearing the computer's sound failed"))?
        .insert(number, capture);

    Ok(SoundStarted {
        session: number,
        own_voice_excluded,
    })
}

/// The session goes on with what comes after.
#[tauri::command(rename = "speech.sound_cut")]
pub async fn speech_sound_cut(
    state: State<'_, SpeechState>,
    request: SoundSessionRequest,
) -> Result<String, CommandError> {
    let slot = state
        .session(request.session)
        .map_err(CommandError::service)?;

    tauri::async_runtime::spawn_blocking(move || {
        slot.lock()
            .ok()
            .and_then(|mut guard| guard.as_mut().map(|session| session.cut()))
            .unwrap_or_default()
    })
    .await
    .map_err(|error| CommandError::service(error.to_string()))
}

#[tauri::command(rename = "speech.sound_stop")]
pub async fn speech_sound_stop(
    state: State<'_, SpeechState>,
    sessions: State<'_, SoundSessions>,
    request: SoundSessionRequest,
) -> Result<(), CommandError> {
    let capture = sessions
        .0
        .lock()
        .map_err(|_| CommandError::service("hearing the computer's sound failed"))?
        .remove(&request.session);

    // Ending the capture's thread ends the recognizing thread too.
    tauri::async_runtime::spawn_blocking(move || drop(capture))
        .await
        .map_err(|error| CommandError::service(error.to_string()))?;
    state
        .close_session(request.session)
        .map_err(CommandError::service)?;

    Ok(())
}

/// The session is looked up for every chunk: unloading the recognizer (voice input off) ends hearing too.
fn recognize(
    app: &AppHandle,
    number: u64,
    heard: &mpsc::Receiver<Vec<f32>>,
    events: &Channel<SoundEvent>,
) {
    let mut speaking = false;

    for chunk in heard {
        let Ok(slot) = app.state::<SpeechState>().session(number) else {
            let _ = events.send(SoundEvent {
                finals: Vec::new(),
                speaking: false,
                ended: Some("the recognizer was unloaded (voice input switched off)".into()),
            });

            return;
        };

        let Ok(mut guard) = slot.lock() else {
            return;
        };

        let Some(session) = guard.as_mut() else {
            return;
        };

        if !session.speaking() && chunk.iter().all(|sample| *sample == 0.0) {
            continue;
        }

        let update = session.feed(&chunk);

        if !update.finals.is_empty() || update.speaking != speaking {
            speaking = update.speaking;
            let _ = events.send(SoundEvent {
                finals: update.finals,
                speaking,
                ended: None,
            });
        }
    }
}
