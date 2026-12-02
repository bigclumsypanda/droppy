//! Matched the same on every system: the whole name first, then a name that holds it, then an id that does. Several
//! that fit as well are not guessed between.

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Program {
    /// In the user's language ("Editor", "Visual Studio Code").
    pub name: String,
    /// An app id or a path.
    pub id: String,
}

/// A path may be a program, a shortcut, or a document opened in its program.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Opening {
    pub target: Target,
    pub args: Option<String>,
    pub cwd: Option<String>,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum Target {
    Program(Program),
    Path(String),
}

impl Opening {
    pub fn named(&self) -> String {
        match &self.target {
            Target::Program(program) => format!("\"{}\"", program.name),
            Target::Path(path) => format!("\"{path}\""),
        }
    }

    /// Words a window of it would likely carry in its title or program.
    pub fn words(&self) -> Vec<String> {
        let name = match &self.target {
            Target::Program(program) => program.name.clone(),
            Target::Path(path) => path
                .rsplit(['\\', '/'])
                .next()
                .unwrap_or(path)
                .rsplit_once('.')
                .map_or_else(|| path.clone(), |(stem, _)| stem.to_string()),
        };

        name.to_lowercase()
            .split(|letter: char| !letter.is_alphanumeric())
            .filter(|word| word.chars().count() >= 3)
            .map(str::to_string)
            .collect()
    }
}

type Fits<'a> = Box<dyn Fn(&Program) -> bool + 'a>;

/// How many names a refusal lists.
const LISTED: usize = 10;

pub fn choose(programs: &[Program], wanted: &str) -> Result<Program, String> {
    let wanted = wanted.trim().to_lowercase();
    let wanted = wanted.strip_suffix(".exe").unwrap_or(&wanted).to_string();

    if wanted.is_empty() {
        return Err("give the program's name".into());
    }

    let named = |program: &Program| program.name.to_lowercase();
    // A name that only starts with the words is no better than one holding them as a word: "chrome" fits "Chrome
    // Remote Desktop" no better than "Google Chrome".
    let tiers: [Fits; 3] = [
        Box::new(|program| named(program) == wanted),
        Box::new(|program| named(program).contains(&wanted)),
        // "notepad.exe", "Microsoft.WindowsCalculator".
        Box::new(|program| program.id.to_lowercase().contains(&wanted)),
    ];

    for fits in tiers {
        let mut found: Vec<&Program> = programs.iter().filter(|program| fits(program)).collect();
        // Two shortcuts to one program are one program.
        found.sort_by_key(|program| program.name.to_lowercase());
        found.dedup_by(|second, first| second.name.to_lowercase() == first.name.to_lowercase());

        match found.as_slice() {
            [] => continue,
            [one] => return Ok((*one).clone()),
            several => {
                let names = several
                    .iter()
                    .take(LISTED)
                    .map(|program| format!("\"{}\"", program.name))
                    .collect::<Vec<_>>()
                    .join(", ");
                let more = several.len().saturating_sub(LISTED);
                let more = if more > 0 {
                    format!(" and {more} more")
                } else {
                    String::new()
                };

                return Err(format!(
                    "\"{wanted}\" fits several programs: {names}{more}; give more of its name"
                ));
            }
        }
    }

    Err(format!(
        "no program the user can start is named \"{wanted}\"; give more of its name as the system shows it, or its path"
    ))
}

pub fn is_path(given: &str) -> bool {
    given.contains(['\\', '/']) || std::path::Path::new(given).is_file()
}

#[cfg(test)]
mod tests {
    use super::*;

    fn program(name: &str, id: &str) -> Program {
        Program {
            name: name.into(),
            id: id.into(),
        }
    }

    fn programs() -> Vec<Program> {
        vec![
            program(
                "Editor",
                "{1AC14E77-02E7-4E5D-B744-2EB1AE5198B7}\\notepad.exe",
            ),
            program("Google Chrome", "Chrome"),
            program("Chrome Remote Desktop", "chrome-remote"),
            program("Visual Studio Code", "Microsoft.VisualStudioCode"),
            program("Rechner", "Microsoft.WindowsCalculator_8wekyb3d8bbwe!App"),
            program("Word", "Microsoft.Office.WINWORD.EXE.15"),
            program("WordPad", "wordpad"),
        ]
    }

    #[test]
    fn the_whole_name_wins_over_a_longer_one_that_starts_with_it() {
        assert_eq!(choose(&programs(), "word").unwrap().name, "Word");
        assert_eq!(choose(&programs(), "EDITOR").unwrap().name, "Editor");
    }

    #[test]
    fn a_word_of_the_name_or_the_file_of_the_id_finds_it() {
        assert_eq!(
            choose(&programs(), "code").unwrap().name,
            "Visual Studio Code"
        );
        assert_eq!(choose(&programs(), "notepad.exe").unwrap().name, "Editor");
        assert_eq!(choose(&programs(), "calculator").unwrap().name, "Rechner");
    }

    #[test]
    fn several_that_fit_as_well_are_listed_not_guessed() {
        let refused = choose(&programs(), "chrome").unwrap_err();

        assert!(
            refused.contains("\"Chrome Remote Desktop\", \"Google Chrome\""),
            "{refused}"
        );
        assert!(choose(&programs(), "photoshop")
            .unwrap_err()
            .contains("no program"));
    }

    #[test]
    fn a_path_and_its_words_are_told_apart_from_a_name() {
        assert!(is_path("C:\\Tools\\app.exe"));
        assert!(!is_path("Visual Studio Code"));

        let opening = Opening {
            target: Target::Path("C:\\notes\\Shopping list.txt".into()),
            args: None,
            cwd: None,
        };

        assert_eq!(opening.words(), vec!["shopping", "list"]);
    }
}
