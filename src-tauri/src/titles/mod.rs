//! Chat titles from a small local model (Qwen3 0.6B), loaded for one title and dropped right after: about half a
//! gigabyte for about a second.

mod asking;
mod qwen;

use std::fs::File;
use std::io::BufReader;
use std::path::Path;
use std::sync::Mutex;

use candle_core::DType;
use tokenizers::Tokenizer;

use asking::prompt;
use qwen::Qwen3;

pub const MODEL_FILE: &str = "model.gguf";
pub const TOKENIZER_FILE: &str = "tokenizer.json";

/// Every character more is read before the title's first word.
const READ_CHARS: usize = 150;
/// As quick as all sixteen threads, leaving half of the CPU to everything else.
const THREADS: usize = 8;
const TITLE_TOKENS: usize = 16;
/// The rotary table's size: the prompt and the title fit well inside.
const POSITIONS: usize = 1024;

/// One title at a time: two would hold the model twice.
static WRITING: Mutex<()> = Mutex::new(());

/// `None` when the model wrote nothing usable.
pub fn write(dir: &Path, message: &str) -> Result<Option<String>, String> {
    let _one = WRITING
        .lock()
        .unwrap_or_else(|poisoned| poisoned.into_inner());
    let threads =
        std::thread::available_parallelism().map_or(THREADS, |count| count.get().min(THREADS));
    let pool = rayon::ThreadPoolBuilder::new()
        .num_threads(threads)
        .build()
        .map_err(|error| format!("the title model has no threads: {error}"))?;

    pool.install(|| write_on(dir, message))
}

fn write_on(dir: &Path, message: &str) -> Result<Option<String>, String> {
    let tokenizer = Tokenizer::from_file(dir.join(TOKENIZER_FILE))
        .map_err(|error| format!("the title model's tokenizer did not load: {error}"))?;
    let file = File::open(dir.join(MODEL_FILE))
        .map_err(|error| format!("the title model is missing: {error}"))?;
    let mut model = Qwen3::load(&mut BufReader::new(file), POSITIONS)
        .map_err(|error| format!("the title model did not load: {error}"))?;
    let read: String = message.chars().take(READ_CHARS).collect();
    let ids = tokenizer
        .encode(prompt(&read), false)
        .map_err(|error| format!("the message could not be read: {error}"))?
        .get_ids()
        .to_vec();
    let ends: Vec<u32> = ["<|im_end|>", "<|endoftext|>"]
        .iter()
        .filter_map(|token| tokenizer.token_to_id(token))
        .collect();
    let mut written = Vec::new();
    let (mut input, mut seen) = (ids, 0usize);

    for _ in 0..TITLE_TOKENS {
        let next = model
            .forward(&input, seen)
            .and_then(|logits| logits.to_dtype(DType::F32)?.argmax(0)?.to_scalar::<u32>())
            .map_err(|error| format!("the title model failed: {error}"))?;
        seen += input.len();

        if ends.contains(&next) {
            break;
        }

        written.push(next);
        let text = tokenizer.decode(&written, true).unwrap_or_default();

        if text.contains('\n') {
            break;
        }

        input = vec![next];
    }

    // Dropped first, so its memory is given back at once.
    drop(model);
    let text = tokenizer
        .decode(&written, true)
        .map_err(|error| format!("the title could not be read: {error}"))?;

    Ok(clean(&text))
}

/// Strips quotes, stars, a "Title:" label and a closing period.
fn clean(text: &str) -> Option<String> {
    let line = text.lines().map(str::trim).find(|line| !line.is_empty())?;
    let unlabelled = [
        "title:",
        "título:",
        "titre :",
        "titre:",
        "titel:",
        "заголовок:",
    ]
    .iter()
    .find_map(|label| {
        line.get(..label.len())
            .filter(|head| head.eq_ignore_ascii_case(label) || head.to_lowercase() == *label)
            .map(|_| &line[label.len()..])
    })
    .unwrap_or(line);
    let wrapping: &[char] = &['"', '\'', '«', '»', '“', '”', '„', '*', '`', ' '];
    // A closing period may sit outside the quotes or inside them.
    let title = unlabelled
        .trim_end_matches('.')
        .trim_matches(wrapping)
        .trim_end_matches('.')
        .trim();

    (!title.is_empty()).then(|| title.to_string())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn asks_in_the_message_alphabet_with_the_message_quoted() {
        assert!(prompt("Помоги с поездкой").contains("«Помоги с поездкой»"));
        assert!(prompt("Help me plan a trip").contains("\"Help me plan a trip\""));
        assert!(prompt("Help").ends_with("<think>\n\n</think>\n\n"));
    }

    /// Writes titles with a downloaded model, timed: `DROPPY_TITLES_MODEL=<its folder> cargo test titles -- --ignored`.
    #[test]
    #[ignore = "needs the downloaded model"]
    fn writes_titles_with_the_model() {
        let Ok(dir) = std::env::var("DROPPY_TITLES_MODEL") else {
            return;
        };

        for message in [
            "Помоги спланировать поездку в Карпаты на выходные, нас трое и у нас одна машина",
            "Can you explain how photosynthesis works? My kid asked me and I forgot",
            "¿Me ayudas a organizar una fiesta de cumpleaños para mi hija de seis años?",
            "Comment est-ce que je peux apprendre la guitare tout seul à la maison ?",
            "Ich brauche Hilfe bei meiner Steuererklärung für das letzte Jahr",
        ] {
            let started = std::time::Instant::now();
            let title = write(Path::new(&dir), message).expect("the model writes");
            println!("{:?} in {:?}", title, started.elapsed());
            assert!(title.is_some_and(|title| !title.is_empty()));
        }
    }

    #[test]
    fn takes_the_title_out_of_what_wraps_it() {
        assert_eq!(clean("«Гейм мастер»").as_deref(), Some("Гейм мастер"));
        assert_eq!(
            clean("**\"Trip to the mountains\"**.").as_deref(),
            Some("Trip to the mountains")
        );
        assert_eq!(clean("Title: Hello there").as_deref(), Some("Hello there"));
        assert_eq!(
            clean("Заголовок: Поездка в Карпаты").as_deref(),
            Some("Поездка в Карпаты")
        );
        assert_eq!(
            clean("\nПоездка\nвторая строка").as_deref(),
            Some("Поездка")
        );
        assert_eq!(clean("«»"), None);
        assert_eq!(clean("  "), None);
    }
}
