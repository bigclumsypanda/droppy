//! The title request. A Cyrillic message is asked in Russian (it titled far better than in English); any other in
//! English, which asks for the title in the message's language. Measured on Qwen3 0.6B: requests written in Spanish,
//! French and German gave longer titles, often the whole message copied, while the English one titled those messages
//! in their own language.

const ENGLISH: (&str, &str) = (
    "You write titles for chats. You never answer or continue the message you are given.",
    "The first message of a chat:\n\"{message}\"\n\nWrite the title of this chat: 2 to 5 words about its topic, in the message's language. Only the title.",
);

const RUSSIAN: (&str, &str) = (
    "Ты пишешь заголовки чатов. Ты никогда не отвечаешь на сообщение и не продолжаешь его.",
    "Первое сообщение чата:\n«{message}»\n\nНапиши заголовок этого чата: 2–5 слов о теме, на языке сообщения. Только заголовок.",
);

/// The message is quoted so the model names it instead of answering it, and thinking is off (Qwen3's empty thinking
/// block). Without the system message the model wrapped titles in labels and quotes; examples of good titles made it
/// copy them.
pub(super) fn prompt(message: &str) -> String {
    let cyrillic = message
        .chars()
        .any(|c| ('\u{0400}'..='\u{04FF}').contains(&c));
    let (role, request) = if cyrillic { RUSSIAN } else { ENGLISH };
    let request = request.replace("{message}", message);

    format!("<|im_start|>system\n{role}<|im_end|>\n<|im_start|>user\n{request}<|im_end|>\n<|im_start|>assistant\n<think>\n\n</think>\n\n")
}
