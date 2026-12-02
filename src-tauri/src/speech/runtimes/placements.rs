//! OmniVoice is left off the CPU on purpose: 55 s for 2.7 s of speech (a Ryzen 7 9700X).

use super::super::catalog::SpeechModelFamily;
use super::Backend;

/// In the order they are offered.
pub fn backends(family: SpeechModelFamily) -> &'static [Backend] {
    match family {
        SpeechModelFamily::NemoTransducer
        | SpeechModelFamily::Whisper
        | SpeechModelFamily::Supertonic => &[Backend::Cpu, Backend::DirectMl],
        SpeechModelFamily::WhisperEar | SpeechModelFamily::OmniVoice => {
            &[Backend::Cuda, Backend::Metal]
        }
        SpeechModelFamily::SileroVad | SpeechModelFamily::QwenTitles => &[Backend::Cpu],
    }
}
