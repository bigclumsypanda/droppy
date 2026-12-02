//! Every entry is a sherpa-onnx release archive, one file, or files from where their makers publish them. Nothing
//! here runs a model.

use serde::Serialize;

const ASR_RELEASE: &str = "https://github.com/k2-fsa/sherpa-onnx/releases/download/asr-models";
const TTS_RELEASE: &str = "https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models";

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum SpeechModelKind {
    Recognizer,
    /// Every recognizer needs it.
    VoiceActivity,
    Voice,
    Titles,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum SpeechModelFamily {
    /// Encoder, decoder, joiner, tokens.
    NemoTransducer,
    /// Encoder, decoder, tokens; the language is detected or given.
    Whisper,
    /// OpenAI's release, on the GPU in the GPU ear's own process.
    WhisperEar,
    SileroVad,
    /// Runs inside the app on the CPU, straight from text (no phonemizer).
    Supertonic,
    /// Voices are packs with one recording per mood, so a line keeps the voice and takes its feeling. Runs on the video
    /// card in a Python engine of its own.
    OmniVoice,
    /// Quantized GGUF with its tokenizer, loaded for one title at a time (`crate::titles`).
    QwenTitles,
}

impl SpeechModelFamily {
    pub fn takes_language(self) -> bool {
        matches!(self, Self::Whisper | Self::WhisperEar)
    }
}

#[derive(Debug, Clone, Copy)]
pub enum ModelSource {
    /// A `.tar.bz2` archive among the sherpa-onnx release assets.
    Archive(&'static str),
    /// One file among the sherpa-onnx release assets, kept as it is.
    File(&'static str),
    Files(&'static [RemoteFile]),
}

#[derive(Debug, Clone, Copy)]
pub struct RemoteFile {
    pub url: &'static str,
    /// Where it goes in the model's folder (`speech_tokenizer/model.safetensors`).
    pub path: &'static str,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum VoiceGender {
    Female,
    Male,
}

#[derive(Debug, Clone, Copy)]
pub struct SpeechVoice {
    /// A saved choice names it, so it stays with its voice.
    pub speaker: i32,
    pub name: &'static str,
    pub gender: VoiceGender,
    /// Its speaker number in the model.
    pub style: i32,
    /// 1 is as the model says it (`stretch::raised`).
    pub pitch: f32,
}

#[derive(Debug, Clone, Copy)]
pub struct SpeechModelEntry {
    pub id: &'static str,
    pub kind: SpeechModelKind,
    pub family: SpeechModelFamily,
    pub title: &'static str,
    /// BCP 47 subtags.
    pub languages: &'static [&'static str],
    /// Megabytes.
    pub size_mb: u32,
    pub source: ModelSource,
    /// Empty for everything else.
    pub voices: &'static [SpeechVoice],
}

/// It detects the language when told none.
const WHISPER_LANGUAGES: &[&str] = &[
    "ru", "en", "uk", "be", "kk", "de", "fr", "es", "it", "pt", "pl", "cs", "nl", "sv", "fi", "tr",
    "el", "he", "ar", "hi", "zh", "ja", "ko",
];

/// It detects them itself.
const PARAKEET_LANGUAGES: &[&str] = &["en", "ru", "uk", "de", "fr", "es", "it", "pl"];

const SUPERTONIC_LANGUAGES: &[&str] = &[
    "ru", "en", "uk", "ar", "bg", "hr", "cs", "da", "nl", "et", "fi", "fr", "de", "el", "hi", "hu",
    "id", "it", "ja", "ko", "lv", "lt", "pl", "pt", "ro", "sk", "sl", "es", "sv", "tr", "vi",
];

/// All ten in `voice.bin` (F1–F5, M1–M5; English as Whisper hears them, P(en) ≥ 0.99, and DNSMOS OVRL 3.05–3.35),
/// numbered as the model numbers them so a saved choice keeps its voice; Pip is M3 raised ×1.45. The first of each
/// gender stands in for another model's voice (`stand_in`); a voice no longer offered falls to the first
/// (`voice_or_stand_in`).
const SUPERTONIC_VOICES: &[SpeechVoice] = &[
    voice(0, "Ava", VoiceGender::Female),
    voice(1, "Lily", VoiceGender::Female),
    voice(2, "Mia", VoiceGender::Female),
    voice(3, "Ella", VoiceGender::Female),
    voice(4, "Zoe", VoiceGender::Female),
    voice(6, "James", VoiceGender::Male),
    voice(7, "Noah", VoiceGender::Male),
    voice(5, "Ethan", VoiceGender::Male),
    voice(8, "Owen", VoiceGender::Male),
    voice(9, "Lucas", VoiceGender::Male),
    raised(10, "Pip", VoiceGender::Male, 7, 1.45),
];

/// From OpenAI's own repositories.
const WHISPER_TURBO_FILES: &[RemoteFile] = &[
    remote(
        "https://huggingface.co/openai/whisper-large-v3-turbo/resolve/main/config.json",
        "config.json",
    ),
    remote(
        "https://huggingface.co/openai/whisper-large-v3-turbo/resolve/main/generation_config.json",
        "generation_config.json",
    ),
    remote(
        "https://huggingface.co/openai/whisper-large-v3-turbo/resolve/main/tokenizer.json",
        "tokenizer.json",
    ),
    remote(
        "https://huggingface.co/openai/whisper-large-v3-turbo/resolve/main/model.safetensors",
        "model.safetensors",
    ),
];

const WHISPER_LARGE_FILES: &[RemoteFile] = &[
    remote(
        "https://huggingface.co/openai/whisper-large-v3/resolve/main/config.json",
        "config.json",
    ),
    remote(
        "https://huggingface.co/openai/whisper-large-v3/resolve/main/generation_config.json",
        "generation_config.json",
    ),
    remote(
        "https://huggingface.co/openai/whisper-large-v3/resolve/main/tokenizer.json",
        "tokenizer.json",
    ),
    remote(
        "https://huggingface.co/openai/whisper-large-v3/resolve/main/model.safetensors",
        "model.safetensors",
    ),
];

/// Common ones of the 646 its model takes by ISO code; a line in another language goes to the fallback voice.
const OMNI_LANGUAGES: &[&str] = &[
    "ru", "en", "uk", "be", "kk", "de", "fr", "es", "it", "pt", "pl", "cs", "nl", "sv", "fi", "tr",
    "el", "he", "ar", "hi", "zh", "ja", "ko", "vi", "id", "ms", "th", "ro", "hu", "da", "nb", "no",
    "sk", "bg", "sr", "hr", "sl", "lt", "lv", "et", "fa", "ur", "bn", "ta", "te", "ka", "hy", "az",
    "uz", "sw", "ca", "eu", "gl", "af", "is", "ga", "cy", "mk", "sq", "mn",
];

/// Packs in `voice-engines/omni-voice/voices`, every one at home in English (a pack recorded in another language gives
/// its English that language's accent). The numbers stay with their places: a saved choice of a voice no longer
/// offered goes to the first (`voice_or_stand_in`).
const OMNI_VOICES: &[SpeechVoice] = &[
    voice(0, "Grace", VoiceGender::Female),
    voice(4, "Chloe", VoiceGender::Female),
    voice(7, "Maya", VoiceGender::Female),
    voice(8, "Eleanor", VoiceGender::Female),
    voice(9, "Vera", VoiceGender::Female),
    voice(1, "Henry", VoiceGender::Male),
    voice(2, "Oliver", VoiceGender::Male),
    voice(10, "Marcus", VoiceGender::Male),
    voice(11, "Arthur", VoiceGender::Male),
    voice(12, "Leo", VoiceGender::Male),
    voice(6, "Pixie", VoiceGender::Female),
];

/// Pinned to the revision that was tried.
const OMNI_FILES: &[RemoteFile] = &[
    remote(
        "https://huggingface.co/k2-fsa/OmniVoice/resolve/3fc979d1cd72492cd679c5ac2611e0d7ac047ba1/config.json",
        "config.json",
    ),
    remote(
        "https://huggingface.co/k2-fsa/OmniVoice/resolve/3fc979d1cd72492cd679c5ac2611e0d7ac047ba1/tokenizer.json",
        "tokenizer.json",
    ),
    remote(
        "https://huggingface.co/k2-fsa/OmniVoice/resolve/3fc979d1cd72492cd679c5ac2611e0d7ac047ba1/tokenizer_config.json",
        "tokenizer_config.json",
    ),
    remote(
        "https://huggingface.co/k2-fsa/OmniVoice/resolve/3fc979d1cd72492cd679c5ac2611e0d7ac047ba1/chat_template.jinja",
        "chat_template.jinja",
    ),
    remote(
        "https://huggingface.co/k2-fsa/OmniVoice/resolve/3fc979d1cd72492cd679c5ac2611e0d7ac047ba1/audio_tokenizer/config.json",
        "audio_tokenizer/config.json",
    ),
    remote(
        "https://huggingface.co/k2-fsa/OmniVoice/resolve/3fc979d1cd72492cd679c5ac2611e0d7ac047ba1/audio_tokenizer/preprocessor_config.json",
        "audio_tokenizer/preprocessor_config.json",
    ),
    remote(
        "https://huggingface.co/k2-fsa/OmniVoice/resolve/3fc979d1cd72492cd679c5ac2611e0d7ac047ba1/audio_tokenizer/model.safetensors",
        "audio_tokenizer/model.safetensors",
    ),
    remote(
        "https://huggingface.co/k2-fsa/OmniVoice/resolve/3fc979d1cd72492cd679c5ac2611e0d7ac047ba1/model.safetensors",
        "model.safetensors",
    ),
];

const fn remote(url: &'static str, path: &'static str) -> RemoteFile {
    RemoteFile { url, path }
}

const fn voice(speaker: i32, name: &'static str, gender: VoiceGender) -> SpeechVoice {
    SpeechVoice {
        speaker,
        name,
        gender,
        style: speaker,
        pitch: 1.0,
    }
}

const fn raised(
    speaker: i32,
    name: &'static str,
    gender: VoiceGender,
    style: i32,
    pitch: f32,
) -> SpeechVoice {
    SpeechVoice {
        speaker,
        name,
        gender,
        style,
        pitch,
    }
}

/// An Apple chip's CPU is slower at Whisper than a PC's, and its GPU is no quicker (M1: Whisper turbo
/// 3.7 s for a 6 s phrase, Parakeet 0.55 s).
const fn on_mac(mac: &'static str, other: &'static str) -> &'static str {
    if cfg!(target_os = "macos") {
        mac
    } else {
        other
    }
}

const fn whisper(
    id: &'static str,
    title: &'static str,
    size_mb: u32,
    file: &'static str,
) -> SpeechModelEntry {
    SpeechModelEntry {
        id,
        kind: SpeechModelKind::Recognizer,
        family: SpeechModelFamily::Whisper,
        title,
        languages: WHISPER_LANGUAGES,
        size_mb,
        source: ModelSource::Archive(file),
        voices: &[],
    }
}

/// Whisper medium and large-v3 are left out: on the CPU large-v3 takes 12 s for a 10 s phrase (turbo: under
/// 2 s).
pub const SPEECH_MODELS: &[SpeechModelEntry] = &[
    whisper(
        "whisper-turbo",
        on_mac(
            "Whisper large-v3 turbo (accurate, but slow on a Mac's CPU: about 3.5 s a phrase on an M1)",
            "Whisper large-v3 turbo (recommended: accurate and quick)",
        ),
        564,
        "sherpa-onnx-whisper-turbo.tar.bz2",
    ),
    whisper(
        "whisper-small",
        "Whisper small (lighter, less accurate)",
        639,
        "sherpa-onnx-whisper-small.tar.bz2",
    ),
    whisper(
        "whisper-base",
        "Whisper base (small and quick, rough)",
        208,
        "sherpa-onnx-whisper-base.tar.bz2",
    ),
    whisper(
        "whisper-tiny",
        "Whisper tiny (the smallest, for weak machines)",
        116,
        "sherpa-onnx-whisper-tiny.tar.bz2",
    ),
    SpeechModelEntry {
        id: "whisper-turbo-gpu",
        kind: SpeechModelKind::Recognizer,
        family: SpeechModelFamily::WhisperEar,
        title: on_mac(
            "Whisper large-v3 turbo on the GPU (Metal: accurate, but no quicker than the CPU on an M1; about 4 GB of memory)",
            "Whisper large-v3 turbo on the GPU (accurate, a quarter of a second a phrase; about 4 GB of its memory)",
        ),
        languages: WHISPER_LANGUAGES,
        size_mb: 1621,
        source: ModelSource::Files(WHISPER_TURBO_FILES),
        voices: &[],
    },
    SpeechModelEntry {
        id: "whisper-large-v3-gpu",
        kind: SpeechModelKind::Recognizer,
        family: SpeechModelFamily::WhisperEar,
        title: on_mac(
            "Whisper large-v3 on the GPU (Metal: the most accurate and the slowest; about 7.5 GB of memory)",
            "Whisper large-v3 on the GPU (the most accurate, half a second a phrase; about 7.5 GB of its memory)",
        ),
        languages: WHISPER_LANGUAGES,
        size_mb: 3090,
        source: ModelSource::Files(WHISPER_LARGE_FILES),
        voices: &[],
    },
    SpeechModelEntry {
        id: "parakeet-v3",
        kind: SpeechModelKind::Recognizer,
        family: SpeechModelFamily::NemoTransducer,
        title: on_mac(
            "Parakeet TDT 0.6B v3 (recommended on a Mac: 25 European languages, about half a second a phrase on an M1)",
            "Parakeet TDT 0.6B v3 (not Whisper: 25 European languages, the quickest)",
        ),
        languages: PARAKEET_LANGUAGES,
        size_mb: 487,
        source: ModelSource::Archive("sherpa-onnx-nemo-parakeet-tdt-0.6b-v3-int8.tar.bz2"),
        voices: &[],
    },
    SpeechModelEntry {
        id: VAD_MODEL_ID,
        kind: SpeechModelKind::VoiceActivity,
        family: SpeechModelFamily::SileroVad,
        title: "Silero VAD",
        languages: &[],
        size_mb: 2,
        source: ModelSource::File("silero_vad.onnx"),
        voices: &[],
    },
    SpeechModelEntry {
        id: "supertonic-3",
        kind: SpeechModelKind::Voice,
        family: SpeechModelFamily::Supertonic,
        title: "Supertonic 3 (quick, on the CPU or a GPU; ten voices, 31 languages)",
        languages: SUPERTONIC_LANGUAGES,
        size_mb: 129,
        source: ModelSource::Archive("sherpa-onnx-supertonic-3-tts-int8-2026-05-11.tar.bz2"),
        voices: SUPERTONIC_VOICES,
    },
    SpeechModelEntry {
        id: "omnivoice",
        kind: SpeechModelKind::Voice,
        family: SpeechModelFamily::OmniVoice,
        title: "OmniVoice (voices that speak with feeling, on the GPU)",
        languages: OMNI_LANGUAGES,
        size_mb: 3120,
        source: ModelSource::Files(OMNI_FILES),
        voices: OMNI_VOICES,
    },
    SpeechModelEntry {
        id: TITLES_MODEL_ID,
        kind: SpeechModelKind::Titles,
        family: SpeechModelFamily::QwenTitles,
        title: "Qwen3 0.6B (writes chat titles, on the CPU)",
        languages: &[],
        size_mb: 496,
        source: ModelSource::Files(TITLES_FILES),
        voices: &[],
    },
];

/// Every install has it (the first-run setup downloads it).
pub const TITLES_MODEL_ID: &str = "qwen3-titles";

/// Pinned to the revisions that were tried.
const TITLES_FILES: &[RemoteFile] = &[
    remote(
        "https://huggingface.co/bartowski/Qwen_Qwen3-0.6B-GGUF/resolve/60b85c0e3d8fe0f6474f406922a26d12aca4550d/Qwen_Qwen3-0.6B-Q4_K_M.gguf",
        crate::titles::MODEL_FILE,
    ),
    remote(
        "https://huggingface.co/Qwen/Qwen3-0.6B/resolve/c1899de289a04d12100db370d81485cdf75e47ca/tokenizer.json",
        crate::titles::TOKENIZER_FILE,
    ),
];

pub fn find(id: &str) -> Option<&'static SpeechModelEntry> {
    SPEECH_MODELS.iter().find(|entry| entry.id == id)
}

pub const VAD_MODEL_ID: &str = "silero-vad";

pub fn release_url(entry: &SpeechModelEntry, file: &str) -> String {
    let base = match entry.kind {
        SpeechModelKind::Voice => TTS_RELEASE,
        SpeechModelKind::Recognizer | SpeechModelKind::VoiceActivity | SpeechModelKind::Titles => {
            ASR_RELEASE
        }
    };

    format!("{base}/{file}")
}

/// The in-app model: it speaks when the chosen one cannot (an unknown language, a failed engine).
pub fn fallback_voice_model() -> Option<&'static SpeechModelEntry> {
    SPEECH_MODELS
        .iter()
        .find(|entry| entry.family == SpeechModelFamily::Supertonic)
}

/// The first of the same gender, else its first.
pub fn stand_in(
    fallback: &'static SpeechModelEntry,
    voice: &SpeechVoice,
) -> Option<&'static SpeechVoice> {
    fallback
        .voices
        .iter()
        .find(|candidate| candidate.gender == voice.gender)
        .or_else(|| fallback.voices.first())
}

/// `supertonic-3:4`.
pub fn voice_id(entry: &SpeechModelEntry, voice: &SpeechVoice) -> String {
    format!("{}:{}", entry.id, voice.speaker)
}

pub fn find_voice(id: &str) -> Option<(&'static SpeechModelEntry, &'static SpeechVoice)> {
    let (model, speaker) = id.split_once(':')?;
    let speaker: i32 = speaker.parse().ok()?;
    let entry = find(model).filter(|entry| entry.kind == SpeechModelKind::Voice)?;
    let voice = entry.voices.iter().find(|voice| voice.speaker == speaker)?;

    Some((entry, voice))
}

/// A voice no longer offered falls to its model's first voice while the model is offered, else to the in-app model's
/// first, so a stale choice is still heard.
pub fn voice_or_stand_in(id: &str) -> Option<(&'static SpeechModelEntry, &'static SpeechVoice)> {
    find_voice(id).or_else(|| {
        let model = id.split_once(':').map_or(id, |(model, _)| model);
        let entry = find(model)
            .filter(|entry| entry.kind == SpeechModelKind::Voice)
            .or_else(fallback_voice_model)?;

        Some((entry, entry.voices.first()?))
    })
}

/// `None` for detect, and for a model that always detects; a language the model does not list is refused.
pub fn recognition_language<'a>(
    entry: &SpeechModelEntry,
    language: Option<&'a str>,
) -> Result<Option<&'a str>, String> {
    let wanted = language.filter(|code| !code.is_empty() && *code != "auto");

    if !entry.family.takes_language() {
        return Ok(None);
    }

    match wanted {
        Some(code) if !entry.languages.contains(&code) => {
            Err(format!("{} cannot be told to expect {code}", entry.title))
        }
        other => Ok(other),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn ids_are_unique_and_urls_point_at_the_release_assets() {
        let mut ids: Vec<&str> = SPEECH_MODELS.iter().map(|entry| entry.id).collect();
        ids.sort_unstable();
        ids.dedup();
        assert_eq!(ids.len(), SPEECH_MODELS.len());

        let vad = find(VAD_MODEL_ID).expect("the VAD is listed");
        assert_eq!(
            release_url(vad, "silero_vad.onnx"),
            "https://github.com/k2-fsa/sherpa-onnx/releases/download/asr-models/silero_vad.onnx"
        );
        assert!(release_url(find("supertonic-3").unwrap(), "x.tar.bz2").contains("/tts-models/"));
    }

    #[test]
    fn a_model_fetched_file_by_file_names_each_file_once_over_https() {
        for entry in SPEECH_MODELS {
            let ModelSource::Files(files) = entry.source else {
                continue;
            };
            let mut paths: Vec<&str> = files.iter().map(|file| file.path).collect();
            paths.sort_unstable();
            paths.dedup();

            assert_eq!(paths.len(), files.len(), "{}", entry.id);
            assert!(files.iter().all(|file| file.url.starts_with("https://")));
            assert!(files.iter().all(|file| !file.path.contains("..")));
            assert!(
                paths.contains(&"model.safetensors") || paths.contains(&crate::titles::MODEL_FILE),
                "{} has its weights",
                entry.id
            );
        }
    }

    #[test]
    fn a_voice_of_another_model_is_stood_in_for_by_one_of_its_gender() {
        let fallback = fallback_voice_model().expect("a voice model runs inside the app");
        let (_, mark) = find_voice("omnivoice:1").expect("the voice exists");
        let (_, xenia) = find_voice("omnivoice:0").expect("the voice exists");
        assert_eq!((mark.name, xenia.name), ("Henry", "Grace"));

        assert_eq!(fallback.id, "supertonic-3");
        assert_eq!(
            stand_in(fallback, mark).map(|voice| voice.name),
            Some("James")
        );
        assert_eq!(
            stand_in(fallback, xenia).map(|voice| voice.name),
            Some("Ava")
        );
    }

    #[test]
    fn a_voice_id_names_a_model_and_one_of_its_voices() {
        let (entry, voice) = find_voice("supertonic-3:7").expect("the voice exists");
        assert_eq!((entry.id, voice.name), ("supertonic-3", "Noah"));
        assert_eq!(voice_id(entry, voice), "supertonic-3:7");

        let (_, pip) = find_voice("supertonic-3:10").expect("the cartoon voice exists");
        assert_eq!((pip.name, pip.style), ("Pip", 7));

        let (_, mia) = find_voice("supertonic-3:2").expect("every voice of the model is offered");
        assert_eq!((mia.name, mia.style), ("Mia", 2));

        assert!(find_voice("supertonic-3").is_none());
        assert!(find_voice("supertonic-3:11").is_none());
        assert!(find_voice("whisper-turbo:0").is_none());
        assert!(find_voice("piper-ru-irina").is_none());

        let (stand_in, _) = voice_or_stand_in("qwen3-tts-1.7b:4").expect("a stand-in");
        assert_eq!(stand_in.id, "supertonic-3");

        let (model, first) = voice_or_stand_in("omnivoice:5").expect("a stand-in");
        assert_eq!((model.id, first.name), ("omnivoice", "Grace"));

        let (_, leo) = find_voice("omnivoice:12").expect("a designed voice is offered");
        assert_eq!(leo.name, "Leo");
    }

    #[test]
    fn only_whisper_is_told_a_language_and_only_one_it_lists() {
        let whisper = find("whisper-turbo").unwrap();
        let parakeet = find("parakeet-v3").unwrap();

        assert_eq!(recognition_language(whisper, Some("ru")), Ok(Some("ru")));
        assert_eq!(recognition_language(whisper, Some("auto")), Ok(None));
        assert_eq!(recognition_language(whisper, None), Ok(None));
        assert!(recognition_language(whisper, Some("xx")).is_err());
        assert_eq!(recognition_language(parakeet, Some("ru")), Ok(None));

        let on_gpu = find("whisper-large-v3-gpu").unwrap();
        assert_eq!(recognition_language(on_gpu, Some("ru")), Ok(Some("ru")));
        assert!(recognition_language(on_gpu, Some("xx")).is_err());
    }
}
