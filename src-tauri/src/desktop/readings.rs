//! One picture read by several OCR languages, joined line by line. A recognizer reads another script as lookalikes
//! of its own (English reads "Новая партия" as "H0BaA napTL.4A"), and such words give themselves away: a digit inside
//! letters, Latin and Cyrillic in one word, a capital after a small letter. Per line, the reading with the fewest
//! such words is kept (the first on a tie); a line only another reading found is added.
//!
//! Some lookalikes give nothing away: a Russian reader reads "Copy" as "Сору". On a tie, a word spelled only in
//! Cyrillic twins of Latin letters takes the Latin word another reader found in its place, unless its line holds a
//! word only Cyrillic can spell (an "и", a "л"): then the line is Russian.

use super::{Bounds, Word};

/// Each a picture's words as one recognizer read them, the preferred one first.
pub fn join(readings: Vec<Vec<Word>>) -> Vec<Word> {
    let mut readings = readings.into_iter();
    let Some(first) = readings.next() else {
        return Vec::new();
    };
    let mut lines = lines_of(first);

    for other in readings {
        for line in lines_of(other) {
            let place = span(&line);

            match lines.iter_mut().find(|known| overlaps(span(known), place)) {
                Some(known) => match odd_words(&line).cmp(&odd_words(known)) {
                    std::cmp::Ordering::Less => *known = line,
                    std::cmp::Ordering::Equal => latin_twins(known, &line),
                    std::cmp::Ordering::Greater => {}
                },
                None => lines.push(line),
            }
        }
    }

    lines.sort_by_key(|line| {
        let place = span(line);
        (place.y, place.x)
    });

    lines
        .into_iter()
        .enumerate()
        .flat_map(|(index, line)| {
            line.into_iter().map(move |word| Word {
                line: index,
                ..word
            })
        })
        .collect()
}

fn odd_words(line: &[Word]) -> usize {
    line.iter().filter(|word| misread(&word.text)).count()
}

pub fn misread(word: &str) -> bool {
    word.split(|c: char| !c.is_alphanumeric())
        .filter(|part| !part.is_empty())
        .any(odd_part)
}

fn odd_part(part: &str) -> bool {
    let chars: Vec<char> = part.chars().collect();
    let latin = chars.iter().any(char::is_ascii_alphabetic);
    let cyrillic = chars.iter().any(|c| matches!(c, '\u{0400}'..='\u{04FF}'));
    // "H0BaA"; "F12", "3D" and "1080p" keep their letters to one side.
    let digit_inside = chars.windows(3).any(|three| {
        three[0].is_alphabetic() && three[1].is_ascii_digit() && three[2].is_alphabetic()
    });
    // "VlrpaTb", or small letters after several capitals ("DPOAOJIXVITb").
    let capital_after_small = chars
        .windows(2)
        .any(|two| two[0].is_lowercase() && two[1].is_uppercase());
    let capitals_then_small = chars.iter().filter(|c| c.is_uppercase()).count() >= 2
        && chars
            .iter()
            .skip_while(|c| !c.is_uppercase())
            .skip(1)
            .skip_while(|c| !c.is_uppercase())
            .any(|c| c.is_lowercase());

    (latin && cyrillic) || digit_inside || capital_after_small || capitals_then_small
}

const TWINS: [(char, char); 26] = [
    ('А', 'A'),
    ('В', 'B'),
    ('Е', 'E'),
    ('К', 'K'),
    ('М', 'M'),
    ('Н', 'H'),
    ('О', 'O'),
    ('Р', 'P'),
    ('С', 'C'),
    ('Т', 'T'),
    ('У', 'Y'),
    ('Х', 'X'),
    ('І', 'I'),
    ('Ј', 'J'),
    ('Ѕ', 'S'),
    ('а', 'a'),
    ('е', 'e'),
    ('о', 'o'),
    ('р', 'p'),
    ('с', 'c'),
    ('у', 'y'),
    ('х', 'x'),
    ('і', 'i'),
    ('ј', 'j'),
    ('ѕ', 's'),
    ('һ', 'h'),
];

fn is_cyrillic(c: char) -> bool {
    matches!(c, '\u{0400}'..='\u{04FF}')
}

/// None when a Cyrillic letter in it has no Latin twin.
fn in_latin(word: &str) -> Option<String> {
    word.chars()
        .map(|c| {
            if is_cyrillic(c) {
                TWINS
                    .iter()
                    .find(|(cyrillic, _)| *cyrillic == c)
                    .map(|(_, latin)| *latin)
            } else {
                Some(c)
            }
        })
        .collect()
}

fn latin_twins(known: &mut [Word], other: &[Word]) {
    if known
        .iter()
        .any(|word| word.text.chars().any(is_cyrillic) && in_latin(&word.text).is_none())
    {
        return;
    }

    for word in known.iter_mut() {
        if !word.text.chars().any(is_cyrillic) {
            continue;
        }

        let Some(latin) = in_latin(&word.text) else {
            continue;
        };

        if other
            .iter()
            .any(|seen| seen.text == latin && overlaps(seen.bounds, word.bounds))
        {
            word.text = latin;
        }
    }
}

fn lines_of(words: Vec<Word>) -> Vec<Vec<Word>> {
    let mut lines: Vec<Vec<Word>> = Vec::new();

    for word in words {
        match lines
            .last_mut()
            .filter(|line| line.first().is_some_and(|first| first.line == word.line))
        {
            Some(line) => line.push(word),
            None => lines.push(vec![word]),
        }
    }

    lines
}

fn span(line: &[Word]) -> Bounds {
    let left = line.iter().map(|word| word.bounds.x).min().unwrap_or(0);
    let top = line.iter().map(|word| word.bounds.y).min().unwrap_or(0);
    let right = line
        .iter()
        .map(|word| word.bounds.x + word.bounds.width)
        .max()
        .unwrap_or(0);
    let bottom = line
        .iter()
        .map(|word| word.bounds.y + word.bounds.height)
        .max()
        .unwrap_or(0);

    Bounds {
        x: left,
        y: top,
        width: right - left,
        height: bottom - top,
    }
}

/// They share more than half the shorter one's height and overlap side to side.
fn overlaps(one: Bounds, other: Bounds) -> bool {
    let shared_height = (one.y + one.height).min(other.y + other.height) - one.y.max(other.y);
    let shared_width = (one.x + one.width).min(other.x + other.width) - one.x.max(other.x);

    shared_width > 0 && shared_height * 2 > one.height.min(other.height)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn line(index: usize, y: i32, texts: &[&str]) -> Vec<Word> {
        texts
            .iter()
            .enumerate()
            .map(|(at, text)| Word {
                text: (*text).to_string(),
                line: index,
                bounds: Bounds {
                    x: 10 + at as i32 * 100,
                    y,
                    width: 90,
                    height: 20,
                },
            })
            .collect()
    }

    fn texts(words: &[Word]) -> Vec<String> {
        let mut lines: Vec<Vec<&str>> = Vec::new();

        for word in words {
            if lines.len() <= word.line {
                lines.resize(word.line + 1, Vec::new());
            }

            lines[word.line].push(&word.text);
        }

        lines.into_iter().map(|line| line.join(" ")).collect()
    }

    #[test]
    fn a_word_of_another_script_read_as_lookalikes_gives_itself_away() {
        for odd in [
            "H0BaA",
            "napTL.4A",
            "DPOAOJIXVITb",
            "VlrpaTb",
            "МопКеу",
            "Mеsh",
        ] {
            assert!(misread(odd), "{odd}");
        }

        for fine in [
            "Новая",
            "партия",
            "File",
            "HELLO",
            "Render",
            "F12",
            "3D",
            "1080p",
            "1280x720",
            "OK",
            "—",
            "42",
        ] {
            assert!(!misread(fine), "{fine}");
        }
    }

    #[test]
    fn latin_words_read_as_cyrillic_twins_are_written_in_latin() {
        let russian = [
            line(0, 10, &["Сору", "Раste"]),
            line(1, 70, &["Сору", "текст"]),
            line(2, 130, &["ОК"]),
        ]
        .concat();
        let english = [
            line(0, 10, &["Copy", "Paste"]),
            line(1, 70, &["Copy", "TeKCT"]),
            line(2, 130, &["OK"]),
        ]
        .concat();

        // "текст" has a letter only Cyrillic spells: its line is Russian, and "Сору" with it.
        assert_eq!(
            texts(&join(vec![russian, english])),
            ["Copy Paste", "Сору текст", "OK"]
        );
    }

    #[test]
    fn each_line_comes_from_the_reading_that_misread_it_least() {
        let english = [
            line(0, 10, &["File", "Edit", "Render"]),
            line(1, 70, &["H0BaA", "napTL.4A", "VlrpaTb"]),
            line(2, 130, &["Add", "Mesh", "Monkey"]),
        ]
        .concat();
        let russian = [
            line(0, 10, &["File", "Edit", "Render"]),
            line(1, 70, &["Новая", "партия", "Играть"]),
            line(2, 130, &["Add", "Меф", "МопКеу"]),
            line(3, 190, &["Выход"]),
        ]
        .concat();

        assert_eq!(
            texts(&join(vec![english, russian])),
            [
                "File Edit Render",
                "Новая партия Играть",
                "Add Mesh Monkey",
                "Выход"
            ]
        );
    }
}
