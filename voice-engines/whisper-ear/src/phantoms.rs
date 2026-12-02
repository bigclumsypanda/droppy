//! What Whisper says over silence: lines subtitles end on, said with its "no speech" score at zero (measured on
//! large-v3 turbo), so they are known by what they say.

const PHANTOMS: &[&str] = &[
    "you",
    "thanks for watching",
    "thank you for watching",
    "thanks for watching and ill see you next time",
    "please subscribe",
    "gracias por ver",
    "gracias por ver el video",
    "suscríbete al canal",
    "merci davoir regardé",
    "merci davoir regardé cette vidéo",
    "abonnez-vous",
    "vielen dank fürs zuschauen",
    "danke fürs zuschauen",
    "продолжение следует",
    "спасибо за просмотр",
    "подписывайтесь на канал",
    "ご視聴ありがとうございました",
    "ご視聴ありがとうございます",
    "시청해주셔서 감사합니다",
    "謝謝觀看",
    "谢谢观看",
];

const CREDITS: &[&str] = &[
    "субтитры",
    "редактор субтитров",
    "subtitles by",
    "subtitled by",
    "untertitel",
    "subtítulos",
    "sous-titres",
    "字幕",
];

pub fn is_phantom(text: &str) -> bool {
    let plain = plain(text);

    PHANTOMS.contains(&plain.as_str()) || CREDITS.iter().any(|credit| plain.starts_with(credit))
}

fn plain(text: &str) -> String {
    let letters: String = text
        .to_lowercase()
        .chars()
        .filter(|letter| letter.is_alphanumeric() || letter.is_whitespace() || *letter == '-')
        .collect();

    letters.split_whitespace().collect::<Vec<_>>().join(" ")
}

#[cfg(test)]
mod tests {
    use super::is_phantom;

    #[test]
    fn the_lines_subtitles_end_on_are_phantoms_however_they_are_written() {
        assert!(is_phantom("Продолжение следует..."));
        assert!(is_phantom(" Thanks for watching! "));
        assert!(is_phantom("you"));
        assert!(is_phantom("ご視聴ありがとうございました"));
        assert!(is_phantom("Субтитры сделал DimaTorzok"));
        assert!(is_phantom(
            "Редактор субтитров А.Семкин Корректор А.Егорова"
        ));
    }

    #[test]
    fn what_a_person_says_is_not() {
        assert!(!is_phantom("Спасибо."));
        assert!(!is_phantom("Thank you."));
        assert!(!is_phantom("You are right."));
        assert!(!is_phantom("Продолжение следует в следующей главе, да?"));
        assert!(!is_phantom(""));
    }
}
