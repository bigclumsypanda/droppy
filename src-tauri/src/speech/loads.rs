//! A model on the GPU takes seconds to load (OmniVoice about five). The last load time is kept, so the next
//! load can show progress even from an engine that says nothing while it loads.

use std::collections::HashMap;
use std::path::PathBuf;
use std::sync::Mutex;
use std::time::Instant;

use serde::Serialize;

use super::catalog::SpeechModelEntry;
use super::runtimes::{Backend, Runtime};

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ModelLoad {
    pub id: &'static str,
    pub title: &'static str,
    /// `voice` or `recognizer`.
    pub kind: &'static str,
    /// `loading`, `ready` or `failed`.
    pub state: &'static str,
    /// 0..1, when the engine tells it.
    pub share: Option<f32>,
    /// `weights`, `warming`, or why it failed.
    pub step: Option<String>,
    pub elapsed_ms: u64,
    pub expected_ms: Option<u64>,
}

pub type LoadNotice = Box<dyn Fn(&ModelLoad) + Send + Sync>;

pub struct Loads {
    notice: LoadNotice,
    /// Kept in this file between runs.
    file: Option<PathBuf>,
    times: Mutex<HashMap<String, u64>>,
}

impl Loads {
    pub fn new(notice: LoadNotice, file: Option<PathBuf>) -> Self {
        let times = file
            .as_ref()
            .and_then(|file| std::fs::read(file).ok())
            .and_then(|bytes| serde_json::from_slice(&bytes).ok())
            .unwrap_or_default();

        Self {
            notice,
            file,
            times: Mutex::new(times),
        }
    }

    pub fn run<T>(
        &self,
        entry: &'static SpeechModelEntry,
        kind: &'static str,
        runtime: &Runtime,
        load: impl FnOnce(&dyn Fn(f32, &str)) -> Result<T, String>,
    ) -> Result<T, String> {
        let started = Instant::now();
        let timed = time_key(entry, runtime);
        let expected_ms = self
            .times
            .lock()
            .ok()
            .and_then(|times| times.get(&timed).copied());
        let tell = |state: &'static str, share: Option<f32>, step: Option<String>| {
            (self.notice)(&ModelLoad {
                id: entry.id,
                title: entry.title,
                kind,
                state,
                share,
                step,
                elapsed_ms: started.elapsed().as_millis() as u64,
                expected_ms,
            });
        };

        tell("loading", None, None);

        let loaded = load(&|share, step| tell("loading", Some(share), Some(step.to_string())));

        match &loaded {
            Ok(_) => {
                self.remember(&timed, started.elapsed().as_millis() as u64);
                tell("ready", Some(1.0), None);
            }
            Err(reason) => tell("failed", None, Some(reason.clone())),
        }

        loaded
    }

    fn remember(&self, id: &str, elapsed_ms: u64) {
        let Ok(mut times) = self.times.lock() else {
            return;
        };

        times.insert(id.to_string(), elapsed_ms);

        if let (Some(file), Ok(bytes)) = (&self.file, serde_json::to_vec(&*times)) {
            let _ = std::fs::write(file, bytes);
        }
    }
}

/// On DirectML it loads apart from the CPU's copy; the ear and OmniVoice keep the keys they always had.
fn time_key(entry: &SpeechModelEntry, runtime: &Runtime) -> String {
    match runtime.backend {
        Backend::DirectMl => format!("{}@{}", entry.id, runtime.backend.key()),
        Backend::Cpu | Backend::Cuda | Backend::Metal => entry.id.to_string(),
    }
}

#[cfg(test)]
mod tests {
    use std::sync::Arc;

    use super::*;
    use crate::speech::catalog;

    #[test]
    fn tells_a_load_from_start_to_end_and_remembers_how_long_it_took() {
        let told = Arc::new(Mutex::new(Vec::new()));
        let heard = Arc::clone(&told);
        let loads = Loads::new(
            Box::new(move |load| {
                heard.lock().unwrap().push((
                    load.state,
                    load.share,
                    load.step.clone(),
                    load.expected_ms,
                ))
            }),
            None,
        );
        let entry = catalog::find("omnivoice").expect("in the catalogue");

        loads
            .run(entry, "voice", &Runtime::cpu(), |report| {
                report(0.5, "weights");
                Ok(())
            })
            .unwrap();
        let _ = loads.run(entry, "voice", &Runtime::cpu(), |_| {
            Err::<(), _>("no CUDA device".to_string())
        });

        let told = told.lock().unwrap();

        assert_eq!(told[0].0, "loading");
        assert_eq!(
            (told[1].1, told[1].2.as_deref()),
            (Some(0.5), Some("weights"))
        );
        assert_eq!(told[2].0, "ready");
        // The second load knows how long the first took.
        assert!(told[3].3.is_some());
        assert_eq!(
            (told[4].0, told[4].2.as_deref()),
            ("failed", Some("no CUDA device"))
        );
    }
}
