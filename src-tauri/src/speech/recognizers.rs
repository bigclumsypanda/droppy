use std::path::Path;
use std::time::{Duration, Instant};

use super::catalog::{SpeechModelEntry, SpeechModelFamily};
use super::ear_process::EarProcess;
use super::engine_process::LoadReport;
use super::engines::SherpaRecognizer;
use super::onnx_process::{recognizer_start, ONNX_ENGINE};
use super::runtimes::{files, Backend, Runtime};

pub trait Hearing: Send + Sync {
    /// A listening session paces its partials by the duration.
    fn timed(&self, samples: &[f32]) -> (String, Duration);

    /// An engine process may have stopped.
    fn usable(&self) -> bool;
}

pub struct Recognizer {
    hearing: Box<dyn Hearing>,
}

impl Recognizer {
    /// `None`: Whisper detects every phrase's language.
    pub fn load(
        dir: &Path,
        entry: &SpeechModelEntry,
        language: Option<&str>,
        runtime: &Runtime,
        report: LoadReport<'_>,
    ) -> Result<Self, String> {
        let hearing: Box<dyn Hearing> = match (entry.family, runtime.backend) {
            (SpeechModelFamily::WhisperEar, Backend::Cuda | Backend::Metal) => {
                Box::new(EngineEar {
                    process: EarProcess::start(dir, report)?,
                    language: language.map(str::to_owned),
                })
            }
            (SpeechModelFamily::NemoTransducer | SpeechModelFamily::Whisper, Backend::DirectMl) => {
                let start = recognizer_start(
                    dir,
                    entry,
                    language,
                    runtime,
                    files::extra(entry.id, Backend::DirectMl),
                )?;

                // The engine is told the language when it starts: a phrase names none.
                Box::new(EngineEar {
                    process: EarProcess::start_with(&ONNX_ENGINE, &start, report)?,
                    language: None,
                })
            }
            (family, Backend::Cpu) => Box::new(SherpaRecognizer::load(dir, family, language)?),
            (_, backend) => return Err(format!("{} does not hear on {backend:?}", entry.title)),
        };

        Ok(Self { hearing })
    }

    #[cfg(test)]
    pub fn of(hearing: Box<dyn Hearing>) -> Self {
        Self { hearing }
    }

    /// Empty for silence.
    pub fn transcribe(&self, samples: &[f32]) -> String {
        self.timed(samples).0
    }

    pub fn timed(&self, samples: &[f32]) -> (String, Duration) {
        self.hearing.timed(samples)
    }

    pub fn usable(&self) -> bool {
        self.hearing.usable()
    }
}

struct EngineEar {
    process: EarProcess,
    language: Option<String>,
}

impl Hearing for EngineEar {
    /// A phrase the engine fails on is heard as nothing, and the failure goes to the log.
    fn timed(&self, samples: &[f32]) -> (String, Duration) {
        if samples.is_empty() {
            return (String::new(), Duration::ZERO);
        }

        let started = Instant::now();
        let text = self
            .process
            .transcribe(samples, self.language.as_deref())
            .unwrap_or_else(|reason| {
                eprintln!("[droppy] the recognizer's engine could not hear a phrase: {reason}");

                String::new()
            });

        (text, started.elapsed())
    }

    fn usable(&self) -> bool {
        self.process.alive()
    }
}
