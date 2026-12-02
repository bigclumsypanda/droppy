//! A window as the few lines a small model reads. A thing keeps its number from look to look of the same window
//! (`Numbering`), so what the agent read before still means what it did.

use std::collections::HashMap;

use super::{Bounds, Control, ControlKind, Target, WindowInfo, Word};

/// The line names the thing, it does not quote it.
const NAME_CHARS: usize = 60;
const VALUE_CHARS: usize = 40;

/// The same thing (role, name, place in the window) keeps its number, and so do words read again a few pixels away,
/// or changed where they stood (a value).
#[derive(Default)]
pub struct Numbering {
    window: i64,
    given: HashMap<String, usize>,
    words: Vec<(usize, String, Bounds)>,
    next: usize,
}

/// Pixels, or half its height when taller.
const WORD_DRIFT: i32 = 8;
/// A word whose box covers this share of where another stood took its place (a value that changed).
const WORD_OVERLAP: f64 = 0.6;

impl Numbering {
    pub fn for_window(&mut self, window: i64) {
        if self.window != window || self.next == 0 {
            *self = Numbering {
                window,
                given: HashMap::new(),
                words: Vec::new(),
                next: 1,
            };
        }
    }

    fn number(&mut self, key: String) -> usize {
        if let Some(number) = self.given.get(&key) {
            return *number;
        }

        let number = self.next;
        self.next += 1;
        self.given.insert(key, number);

        number
    }

    /// The same words close to where they were keep theirs; else words standing where others stood take theirs; `taken`
    /// are numbers this look gave already.
    fn word(&mut self, text: &str, place: Bounds, taken: &HashMap<usize, Target>) -> usize {
        let center = place.center();
        let drift = WORD_DRIFT.max(place.height / 2);
        let free = |number: &usize| !taken.contains_key(number);
        let same = self
            .words
            .iter()
            .filter(|(number, known, _)| known == text && free(number))
            .map(|(number, _, was)| {
                let (x, y) = was.center();

                (*number, (x - center.0).abs().max((y - center.1).abs()))
            })
            .filter(|(_, distance)| *distance <= drift)
            .min_by_key(|(_, distance)| *distance)
            .map(|(number, _)| number);
        let replaced = || {
            self.words
                .iter()
                .filter(|(number, _, was)| free(number) && overlap(*was, place) >= WORD_OVERLAP)
                .map(|(number, _, _)| *number)
                .next()
        };
        let number = same.or_else(replaced).unwrap_or_else(|| {
            let number = self.next;
            self.next += 1;
            number
        });

        self.words.retain(|(known, _, _)| *known != number);
        self.words.push((number, text.to_string(), place));

        number
    }
}

/// Share of the smaller box the other covers.
fn overlap(one: Bounds, other: Bounds) -> f64 {
    let width = (one.x + one.width).min(other.x + other.width) - one.x.max(other.x);
    let height = (one.y + one.height).min(other.y + other.height) - one.y.max(other.y);

    if width <= 0 || height <= 0 {
        return 0.0;
    }

    let smaller = (one.width * one.height)
        .min(other.width * other.height)
        .max(1);

    f64::from(width * height) / f64::from(smaller)
}

/// From the window's corner, so a window that moved keeps its numbers.
fn in_window(bounds: Bounds, window: &WindowInfo) -> Bounds {
    Bounds {
        x: bounds.x - window.bounds.x,
        y: bounds.y - window.bounds.y,
        ..bounds
    }
}

pub struct LookText {
    pub text: String,
    pub targets: HashMap<usize, Target>,
    /// Whether each is actionable (not a label or text).
    pub labels: Vec<(usize, String, bool)>,
    pub more: usize,
}

pub fn compose(
    window: &WindowInfo,
    controls: &[Control],
    words: &[Word],
    find: Option<&str>,
    limit: usize,
    numbering: &mut Numbering,
) -> LookText {
    let needle = find
        .map(|text| text.to_lowercase())
        .filter(|text| !text.is_empty());
    let matches = |name: &str, value: Option<&String>| match &needle {
        None => true,
        Some(needle) => {
            name.to_lowercase().contains(needle)
                || value.is_some_and(|value| value.to_lowercase().contains(needle))
        }
    };

    let interactive = controls
        .iter()
        .filter(|control| {
            control.kind == ControlKind::Interactive
                && matches(&control.name, control.value.as_ref())
        })
        .count();
    // Labels take what room the controls leave; words read off the picture take what is left after both.
    let label_room = limit.saturating_sub(interactive);

    let mut lines = vec![format!(
        "Window \"{}\" ({})",
        clip(&window.title, NAME_CHARS),
        window.app
    )];
    let mut targets = HashMap::new();
    let mut named = Vec::new();
    let mut labels = 0;
    let mut more = 0;

    for control in controls {
        if !matches(&control.name, control.value.as_ref()) {
            continue;
        }

        match control.kind {
            ControlKind::Heading => {
                if needle.is_none() {
                    lines.push(format!(
                        "-- {} \"{}\"",
                        control.role,
                        clip(&control.name, NAME_CHARS)
                    ));
                }

                continue;
            }
            ControlKind::Label if labels >= label_room => {
                more += 1;

                continue;
            }
            ControlKind::Label => labels += 1,
            ControlKind::Interactive if targets.len() >= limit => {
                more += 1;

                continue;
            }
            ControlKind::Interactive => {}
        }

        let place = in_window(control.bounds, window);
        let number = numbering.number(format!(
            "{}|{}|{}|{}",
            control.role,
            control.name,
            place.x / 4,
            place.y / 4
        ));

        // The same thing read twice (a popup seen as the window and as its popup) is told once.
        if targets.contains_key(&number) {
            continue;
        }

        targets.insert(
            number,
            Target::Control {
                index: control.index,
                bounds: control.bounds,
            },
        );
        named.push((
            number,
            control.name.clone(),
            control.kind == ControlKind::Interactive,
        ));
        lines.push(control_line(number, control));
    }

    let word_room = limit.saturating_sub(targets.len());
    let mut current_line = None;
    let mut line_text = String::new();

    for word in words.iter().filter(|word| matches(&word.text, None)) {
        if targets.len() >= limit || word_room == 0 {
            more += 1;

            continue;
        }

        if current_line != Some(word.line) {
            if !line_text.is_empty() {
                lines.push(std::mem::take(&mut line_text));
            }

            line_text.push_str("text:");
            current_line = Some(word.line);
        }

        let number = numbering.word(&word.text, in_window(word.bounds, window), &targets);

        if targets.contains_key(&number) {
            continue;
        }

        targets.insert(
            number,
            Target::Words {
                bounds: word.bounds,
            },
        );
        named.push((number, word.text.clone(), false));
        line_text.push_str(&format!(" #{number} {}", clip(&word.text, NAME_CHARS)));
    }

    if !line_text.is_empty() {
        lines.push(line_text);
    }

    let mut lines = tidy_headings(lines);

    if targets.is_empty() {
        lines.push(if needle.is_some() {
            "nothing matches; look again without find".into()
        } else {
            "no controls or text found; take a screen_shot".into()
        });
    }

    if more > 0 {
        lines.push(format!("({more} more not shown; give find to narrow)"));
    }

    LookText {
        text: lines.join("\n"),
        targets,
        labels: named,
        more,
    }
}

fn tidy_headings(lines: Vec<String>) -> Vec<String> {
    let mut kept: Vec<String> = Vec::with_capacity(lines.len());

    for (index, line) in lines.iter().enumerate() {
        if line.starts_with("-- ")
            && (lines
                .get(index + 1)
                .is_none_or(|next| next.starts_with("-- "))
                || kept.last() == Some(line))
        {
            continue;
        }

        kept.push(line.clone());
    }

    kept
}

fn control_line(number: usize, control: &Control) -> String {
    let mut line = format!("#{number} {}", control.role);

    if !control.name.is_empty() {
        line.push_str(&format!(" \"{}\"", clip(&control.name, NAME_CHARS)));
    }

    if let Some(value) = control
        .value
        .as_ref()
        .filter(|value| !value.is_empty() && **value != control.name)
    {
        line.push_str(&format!(" = \"{}\"", clip(value, VALUE_CHARS)));
    }

    if !control.states.is_empty() {
        line.push_str(&format!(" ({})", control.states.join(", ")));
    }

    line
}

fn clip(text: &str, max: usize) -> String {
    let flat: String = text.split_whitespace().collect::<Vec<_>>().join(" ");

    if flat.chars().count() <= max {
        return flat;
    }

    format!("{}…", flat.chars().take(max).collect::<String>())
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::desktop::Bounds;

    fn control(index: usize, kind: ControlKind, role: &str, name: &str) -> Control {
        Control {
            index,
            kind,
            role: role.into(),
            name: name.into(),
            value: None,
            states: vec![],
            bounds: Bounds {
                x: index as i32 * 10,
                y: 0,
                width: 10,
                height: 10,
            },
        }
    }

    fn window() -> WindowInfo {
        WindowInfo {
            handle: 1,
            title: "Untitled - Notepad".into(),
            app: "notepad.exe".into(),
            minimized: false,
            bounds: Bounds::default(),
        }
    }

    #[test]
    fn numbers_controls_heads_containers_and_reads_words_by_line() {
        let mut edit = control(2, ControlKind::Interactive, "edit", "Text editor");
        edit.value = Some("hello".into());
        edit.states = vec!["focused"];
        let controls = [
            control(0, ControlKind::Heading, "menu bar", "Application"),
            control(1, ControlKind::Interactive, "menu item", "File"),
            edit,
        ];
        let words = [
            Word {
                text: "Layout".into(),
                bounds: Bounds::default(),
                line: 0,
            },
            Word {
                text: "Shading".into(),
                bounds: Bounds::default(),
                line: 0,
            },
        ];

        let mut numbering = Numbering::default();
        numbering.for_window(1);
        let look = compose(&window(), &controls, &words, None, 10, &mut numbering);

        assert_eq!(
            look.text,
            "Window \"Untitled - Notepad\" (notepad.exe)\n-- menu bar \"Application\"\n#1 menu item \"File\"\n#2 edit \"Text editor\" = \"hello\" (focused)\ntext: #3 Layout #4 Shading"
        );
        assert_eq!(look.targets.len(), 4);

        let more = [
            control(9, ControlKind::Interactive, "button", "New"),
            controls[2].clone(),
        ];
        let again = compose(&window(), &more, &[], None, 10, &mut numbering);

        assert!(
            again.text.contains("#5 button \"New\"")
                && again.text.contains("#2 edit \"Text editor\"")
        );
    }

    #[test]
    fn keeps_controls_before_labels_and_says_what_did_not_fit() {
        let controls = [
            control(0, ControlKind::Label, "text", "Hint"),
            control(1, ControlKind::Interactive, "button", "OK"),
            control(2, ControlKind::Interactive, "button", "Cancel"),
        ];

        let mut numbering = Numbering::default();
        numbering.for_window(1);
        let look = compose(&window(), &controls, &[], None, 2, &mut numbering);

        assert!(
            look.text.contains("#1 button \"OK\"") && look.text.contains("#2 button \"Cancel\"")
        );
        assert!(look
            .text
            .ends_with("(1 more not shown; give find to narrow)"));

        let found = compose(&window(), &controls, &[], Some("canc"), 10, &mut numbering);

        assert!(found.text.ends_with("#2 button \"Cancel\""));
    }

    fn word(text: &str, x: i32, y: i32) -> Word {
        Word {
            text: text.into(),
            line: 0,
            bounds: Bounds {
                x,
                y,
                width: 40,
                height: 14,
            },
        }
    }

    #[test]
    fn words_read_again_keep_their_numbers_through_drift_a_moved_window_and_a_changed_value() {
        let mut numbering = Numbering::default();
        let mut window = window();
        numbering.for_window(window.handle);

        let first = compose(
            &window,
            &[],
            &[word("Location", 100, 50), word("1 m", 200, 50)],
            None,
            50,
            &mut numbering,
        );
        let numbers = |look: &LookText, text: &str| {
            look.labels
                .iter()
                .find(|(_, words, _)| words == text)
                .map(|(number, _, _)| *number)
        };
        let location = numbers(&first, "Location").expect("numbered");
        let value = numbers(&first, "1 m").expect("numbered");

        // Read 3 pixels off, in a window that moved 120 pixels, the value now 2.5 m: the same numbers.
        window.bounds.x += 120;
        let again = compose(
            &window,
            &[],
            &[word("Location", 223, 52), word("2.5 m", 321, 50)],
            None,
            50,
            &mut numbering,
        );

        assert_eq!(numbers(&again, "Location"), Some(location));
        assert_eq!(numbers(&again, "2.5 m"), Some(value));

        let more = compose(
            &window,
            &[],
            &[word("Scale", 220, 300)],
            None,
            50,
            &mut numbering,
        );
        assert!(numbers(&more, "Scale").is_some_and(|number| number != location && number != value));
    }
}
