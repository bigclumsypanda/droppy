//! Paths are absolute: the webview resolves relative ones against the chat's folder. Like a coding agent, Droppy may
//! touch any file the user can; a delete goes to the system trash.

use std::fs;
use std::io::{BufRead, BufReader, Read};
use std::path::{Path, PathBuf};
use std::time::UNIX_EPOCH;

use ignore::WalkBuilder;
use regex::RegexBuilder;
use serde::Serialize;

/// The caller pages with offset/limit.
pub const MAX_TEXT_BYTES: u64 = 8 * 1024 * 1024;

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Entry {
    /// Relative to the listed folder, with `/`.
    pub path: String,
    pub kind: &'static str,
    pub size: u64,
    /// Milliseconds since the Unix epoch, when the system knows it.
    pub modified: Option<u64>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Listing {
    pub entries: Vec<Entry>,
    pub truncated: bool,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct TextFile {
    pub content: String,
    pub size: u64,
    /// Not UTF-8 text: `content` is empty.
    pub binary: bool,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Match {
    pub path: String,
    pub line: u64,
    pub text: String,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Matches {
    pub matches: Vec<Match>,
    pub truncated: bool,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PathInfo {
    pub exists: bool,
    pub kind: Option<&'static str>,
    pub size: u64,
}

pub fn absolute(path: &str) -> Result<PathBuf, String> {
    let path = PathBuf::from(path);

    if path.is_absolute() {
        Ok(path)
    } else {
        Err(format!("'{}' is not an absolute path", path.display()))
    }
}

fn relative(root: &Path, path: &Path) -> String {
    path.strip_prefix(root)
        .unwrap_or(path)
        .to_string_lossy()
        .replace('\\', "/")
}

fn modified(metadata: &fs::Metadata) -> Option<u64> {
    metadata
        .modified()
        .ok()
        .and_then(|time| time.duration_since(UNIX_EPOCH).ok())
        .map(|elapsed| elapsed.as_millis() as u64)
}

/// Honours `.gitignore` but shows dotfiles (`.agents`, `.mcp.json`) and never enters `.git`.
fn walker(root: &Path, depth: Option<usize>) -> ignore::Walk {
    WalkBuilder::new(root)
        .hidden(false)
        .max_depth(depth)
        .filter_entry(|entry| entry.file_name() != ".git" && entry.file_name() != "node_modules")
        .sort_by_file_path(|a, b| a.cmp(b))
        .build()
}

/// `depth` 1 is its own entries; `pattern` is a glob.
pub fn list(
    root: &Path,
    depth: usize,
    pattern: Option<&str>,
    limit: usize,
) -> Result<Listing, String> {
    if !root.is_dir() {
        return Err(format!("'{}' is not a folder", root.display()));
    }

    let matcher = match pattern {
        Some(glob) => Some(
            globset::GlobBuilder::new(glob)
                .literal_separator(false)
                .build()
                .map_err(|error| format!("bad pattern: {error}"))?
                .compile_matcher(),
        ),
        None => None,
    };
    let mut entries = Vec::new();
    let mut truncated = false;

    for entry in walker(root, Some(depth.max(1))).flatten() {
        if entry.depth() == 0 {
            continue;
        }

        let path = relative(root, entry.path());

        if matcher.as_ref().is_some_and(|glob| !glob.is_match(&path)) {
            continue;
        }

        if entries.len() >= limit {
            truncated = true;
            break;
        }

        let metadata = entry.metadata().ok();
        // A link or a Windows junction to a folder ("Application Data") lists as the folder it points at.
        let is_dir = entry
            .file_type()
            .is_some_and(|kind| kind.is_dir() || (kind.is_symlink() && entry.path().is_dir()));
        entries.push(Entry {
            path,
            kind: if is_dir { "dir" } else { "file" },
            size: metadata
                .as_ref()
                .map_or(0, |data| if is_dir { 0 } else { data.len() }),
            modified: metadata.as_ref().and_then(modified),
        });
    }

    Ok(Listing { entries, truncated })
}

pub fn read_text(path: &Path) -> Result<TextFile, String> {
    let metadata =
        fs::metadata(path).map_err(|error| format!("cannot read '{}': {error}", path.display()))?;

    if metadata.is_dir() {
        return Err(format!("'{}' is a folder", path.display()));
    }

    let mut bytes = Vec::new();
    fs::File::open(path)
        .and_then(|file| file.take(MAX_TEXT_BYTES).read_to_end(&mut bytes))
        .map_err(|error| format!("cannot read '{}': {error}", path.display()))?;

    let binary = bytes.iter().take(8000).any(|byte| *byte == 0);

    match (binary, String::from_utf8(bytes)) {
        (false, Ok(content)) => Ok(TextFile {
            content,
            size: metadata.len(),
            binary: false,
        }),
        _ => Ok(TextFile {
            content: String::new(),
            size: metadata.len(),
            binary: true,
        }),
    }
}

pub fn read_bytes(path: &Path, max: u64) -> Result<Vec<u8>, String> {
    let size = fs::metadata(path)
        .map_err(|error| format!("cannot read '{}': {error}", path.display()))?
        .len();

    if size > max {
        return Err(format!(
            "'{}' is {size} bytes, more than {max}",
            path.display()
        ));
    }

    fs::read(path).map_err(|error| format!("cannot read '{}': {error}", path.display()))
}

/// Written to a sibling first, so a failure leaves the old file whole.
pub fn write(path: &Path, bytes: &[u8]) -> Result<u64, String> {
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent)
            .map_err(|error| format!("cannot make '{}': {error}", parent.display()))?;
    }

    crate::filesystem::atomic_write(path, bytes)
        .map_err(|error| format!("cannot write '{}': {error}", path.display()))?;

    Ok(bytes.len() as u64)
}

pub fn make_folder(path: &Path) -> Result<(), String> {
    fs::create_dir_all(path).map_err(|error| format!("cannot make '{}': {error}", path.display()))
}

pub fn rename(from: &Path, to: &Path) -> Result<(), String> {
    if to.exists() {
        return Err(format!("'{}' already exists", to.display()));
    }

    if let Some(parent) = to.parent() {
        fs::create_dir_all(parent)
            .map_err(|error| format!("cannot make '{}': {error}", parent.display()))?;
    }

    fs::rename(from, to).map_err(|error| format!("cannot move '{}': {error}", from.display()))
}

pub fn trash(path: &Path) -> Result<(), String> {
    if !path.exists() {
        return Err(format!("'{}' does not exist", path.display()));
    }

    trash::delete(path)
        .map_err(|error| format!("cannot move '{}' to the trash: {error}", path.display()))
}

pub fn info(path: &Path) -> PathInfo {
    match fs::metadata(path) {
        Ok(metadata) => PathInfo {
            exists: true,
            kind: Some(if metadata.is_dir() { "dir" } else { "file" }),
            size: if metadata.is_dir() { 0 } else { metadata.len() },
        },
        Err(_) => PathInfo {
            exists: false,
            kind: None,
            size: 0,
        },
    }
}

/// `root` is a folder or one file; `pattern` a regex, `glob` filters paths.
pub fn search(
    root: &Path,
    pattern: &str,
    glob: Option<&str>,
    ignore_case: bool,
    limit: usize,
) -> Result<Matches, String> {
    let regex = RegexBuilder::new(pattern)
        .case_insensitive(ignore_case)
        .build()
        .map_err(|error| format!("bad pattern: {error}"))?;
    let files = match glob {
        Some(glob) => Some(
            globset::GlobBuilder::new(glob)
                .literal_separator(false)
                .build()
                .map_err(|error| format!("bad glob: {error}"))?
                .compile_matcher(),
        ),
        None => None,
    };
    let base = if root.is_file() {
        root.parent().unwrap_or(root)
    } else {
        root
    };
    let mut matches = Vec::new();

    for entry in walker(root, None).flatten() {
        if !entry.file_type().is_some_and(|kind| kind.is_file()) {
            continue;
        }

        let path = relative(base, entry.path());

        if files
            .as_ref()
            .is_some_and(|glob| !glob.is_match(&path) && !glob.is_match(entry.file_name()))
        {
            continue;
        }

        let Ok(file) = fs::File::open(entry.path()) else {
            continue;
        };

        for (index, line) in BufReader::new(file.take(MAX_TEXT_BYTES))
            .lines()
            .enumerate()
        {
            // A line that is not UTF-8 means a binary file: skip the rest of it.
            let Ok(line) = line else {
                break;
            };

            if regex.is_match(&line) {
                if matches.len() >= limit {
                    return Ok(Matches {
                        matches,
                        truncated: true,
                    });
                }

                let text: String = line.trim().chars().take(300).collect();
                matches.push(Match {
                    path: path.clone(),
                    line: index as u64 + 1,
                    text,
                });
            }
        }
    }

    Ok(Matches {
        matches,
        truncated: false,
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    fn scratch(name: &str) -> PathBuf {
        let dir = crate::filesystem::real_temp_dir()
            .join(format!("droppy-files-{name}-{}", std::process::id()));
        let _ = fs::remove_dir_all(&dir);
        fs::create_dir_all(&dir).unwrap();
        dir
    }

    #[test]
    fn lists_writes_and_searches() {
        let root = scratch("walk");
        write(&root.join("src/a.txt"), b"hello\nworld\n").unwrap();
        write(
            &root.join(".agents/skills/x/SKILL.md"),
            b"---\nname: x\n---\n",
        )
        .unwrap();

        let listing = list(&root, 5, None, 100).unwrap();
        let paths: Vec<&str> = listing
            .entries
            .iter()
            .map(|entry| entry.path.as_str())
            .collect();
        assert!(paths.contains(&"src/a.txt"));
        assert!(paths.contains(&".agents/skills/x/SKILL.md"));

        let found = search(&root, "wor", Some("*.txt"), false, 10).unwrap();
        assert_eq!(found.matches.len(), 1);
        assert_eq!(found.matches[0].line, 2);

        assert!(!read_text(&root.join("src/a.txt")).unwrap().binary);
        let _ = fs::remove_dir_all(&root);
    }

    #[test]
    fn refuses_relative_paths() {
        assert!(absolute("notes.txt").is_err());
    }
}
