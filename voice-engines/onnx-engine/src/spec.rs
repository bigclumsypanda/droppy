//! `src-tauri/src/speech/onnx_process.rs` writes this; DirectML's adapter comes in the environment (`models::load`).

use std::collections::HashMap;

use serde::Deserialize;

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Spec {
    pub model: Model,
    /// ONNX Runtime's provider as sherpa-onnx names it: `directml`, `cpu`.
    pub provider: String,
    pub threads: i32,
}

#[derive(Debug, Deserialize)]
#[serde(tag = "kind", rename_all = "camelCase")]
pub enum Model {
    /// A NeMo transducer (Parakeet).
    #[serde(rename_all = "camelCase")]
    Transducer {
        encoder: String,
        decoder: String,
        joiner: String,
        tokens: String,
    },
    #[serde(rename_all = "camelCase")]
    Whisper {
        encoder: String,
        decoder: String,
        tokens: String,
        #[serde(default)]
        language: Option<String>,
        /// Options every stream is given (`max_tokens_per_second`).
        #[serde(default)]
        options: HashMap<String, String>,
    },
    #[serde(rename_all = "camelCase")]
    Supertonic {
        duration_predictor: String,
        text_encoder: String,
        vector_estimator: String,
        vocoder: String,
        tts_json: String,
        unicode_indexer: String,
        voice_style: String,
        steps: i32,
    },
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_spec_names_its_model_and_where_it_runs() {
        let spec: Spec = serde_json::from_str(
            r#"{"model":{"kind":"transducer","encoder":"e","decoder":"d","joiner":"j","tokens":"t"},"provider":"directml","threads":4}"#,
        )
        .unwrap();

        assert!(matches!(spec.model, Model::Transducer { .. }));
        assert_eq!((spec.provider.as_str(), spec.threads), ("directml", 4));

        let voice: Spec = serde_json::from_str(
            r#"{"model":{"kind":"supertonic","durationPredictor":"a","textEncoder":"b","vectorEstimator":"c","vocoder":"d","ttsJson":"e","unicodeIndexer":"f","voiceStyle":"g","steps":8},"provider":"directml","threads":4}"#,
        )
        .unwrap();

        assert!(matches!(voice.model, Model::Supertonic { steps: 8, .. }));
    }
}
