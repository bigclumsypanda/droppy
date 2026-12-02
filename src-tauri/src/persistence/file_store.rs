//! Content-addressed store (`files/<sha256>`): bytes are kept once whatever names them, checked by content and
//! written atomically; a hash is validated as lowercase hex before it becomes a path.

use std::collections::HashSet;
use std::path::{Path, PathBuf};

use serde::Serialize;

use super::file_types::{
    sha256_hex, type_for_name, MAX_WORKSPACE_FILE_BYTES, MAX_WORKSPACE_FILE_NAME_CHARS,
};
use crate::filesystem::{atomic_write, ensure_directory};

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct StagedFile {
    pub sha256: String,
    pub size: u64,
    pub media_type: String,
    pub suggested_name: String,
}

#[derive(Debug, Clone)]
pub struct FileStore {
    root: PathBuf,
}

impl FileStore {
    pub fn new(root: PathBuf) -> Self {
        Self { root }
    }

    /// The same bytes kept twice stay one file.
    pub fn stage(&self, name: &str, bytes: &[u8]) -> Result<StagedFile, String> {
        let name = display_name(name);
        let file_type = type_for_name(&name)
            .ok_or_else(|| format!("{name}: this file type is not supported"))?;

        if bytes.is_empty() {
            return Err(format!("{name}: the file is empty"));
        }

        if bytes.len() as u64 > MAX_WORKSPACE_FILE_BYTES {
            return Err(format!(
                "{name}: files up to {} MB can be added",
                MAX_WORKSPACE_FILE_BYTES / (1024 * 1024)
            ));
        }

        if !file_type.matches(bytes) {
            return Err(format!(
                "{name}: the content is not a .{} file",
                file_type.extension
            ));
        }

        let sha256 = sha256_hex(bytes);
        let path = self.root.join(&sha256);

        if !path.is_file() {
            ensure_directory(&self.root)
                .and_then(|()| atomic_write(&path, bytes))
                .map_err(|error| format!("{name}: cannot keep the file: {error}"))?;
        }

        Ok(StagedFile {
            sha256,
            size: bytes.len() as u64,
            media_type: file_type.media_type.to_string(),
            suggested_name: name,
        })
    }

    pub fn read(&self, sha256: &str) -> Result<Vec<u8>, String> {
        let path = self.path_for(sha256)?;

        std::fs::read(&path).map_err(|error| format!("cannot read file {sha256}: {error}"))
    }

    pub fn sweep(&self, keep: &HashSet<String>) -> usize {
        let Ok(entries) = std::fs::read_dir(&self.root) else {
            return 0;
        };

        entries
            .flatten()
            .filter(|entry| entry.file_type().is_ok_and(|kind| kind.is_file()))
            .filter(|entry| {
                let name = entry.file_name().to_string_lossy().into_owned();
                is_sha256(&name) && !keep.contains(&name)
            })
            .filter(|entry| std::fs::remove_file(entry.path()).is_ok())
            .count()
    }

    fn path_for(&self, sha256: &str) -> Result<PathBuf, String> {
        if !is_sha256(sha256) {
            return Err(format!("{sha256} is not a file hash"));
        }

        Ok(self.root.join(sha256))
    }

    #[cfg(test)]
    fn root(&self) -> &Path {
        &self.root
    }
}

/// Exactly 64 lowercase hex characters: the only form a stored name takes.
pub fn is_sha256(value: &str) -> bool {
    value.len() == 64
        && value
            .bytes()
            .all(|byte| byte.is_ascii_digit() || (b'a'..=b'f').contains(&byte))
}

/// Never a path: the last component, cut to the name limit.
pub fn display_name(name: &str) -> String {
    let base = name.rsplit(['/', '\\']).next().unwrap_or(name).trim();
    let base = if base.is_empty() { "file" } else { base };

    if base.chars().count() <= MAX_WORKSPACE_FILE_NAME_CHARS {
        return base.to_string();
    }

    // Keep the extension: it says the type.
    let (stem, extension) = base.rsplit_once('.').unwrap_or((base, ""));
    let keep = MAX_WORKSPACE_FILE_NAME_CHARS.saturating_sub(extension.chars().count() + 1);
    let stem: String = stem.chars().take(keep).collect();

    format!("{stem}.{extension}")
}

pub fn path_display_name(path: &Path) -> String {
    path.file_name()
        .map(|name| name.to_string_lossy().into_owned())
        .unwrap_or_else(|| path.to_string_lossy().into_owned())
}

#[cfg(test)]
mod tests {
    use super::*;

    fn temp_store(label: &str) -> FileStore {
        let root = crate::filesystem::real_temp_dir()
            .join(format!("droppy-file-store-{label}-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&root);
        FileStore::new(root)
    }

    #[test]
    fn keeps_checked_bytes_once_and_reads_them_back() {
        let store = temp_store("keep");
        let first = store
            .stage("notes.txt", b"hello")
            .expect("text is accepted");
        let second = store
            .stage("again.txt", b"hello")
            .expect("same bytes again");

        assert_eq!(first.sha256, second.sha256);
        assert_eq!(first.media_type, "text/plain");
        assert_eq!(store.read(&first.sha256).unwrap(), b"hello");
        assert_eq!(std::fs::read_dir(store.root()).unwrap().count(), 1);
    }

    #[test]
    fn refuses_content_that_is_not_its_type_and_names_that_are_paths() {
        let store = temp_store("refuse");

        assert!(store.stage("picture.png", b"not a png").is_err());
        assert!(store.read("../escape").is_err());
        assert!(store.read(&"A".repeat(64)).is_err());
        assert_eq!(display_name("C:\\secret\\dir\\photo.png"), "photo.png");
    }

    #[test]
    fn sweep_removes_only_files_nothing_names() {
        let store = temp_store("sweep");
        let kept = store.stage("a.txt", b"keep me").unwrap();
        let dropped = store.stage("b.txt", b"drop me").unwrap();
        let keep: HashSet<String> = [kept.sha256.clone()].into_iter().collect();

        assert_eq!(store.sweep(&keep), 1);
        assert!(store.read(&kept.sha256).is_ok());
        assert!(store.read(&dropped.sha256).is_err());
    }
}
