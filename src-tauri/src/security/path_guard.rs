//! Every file operation on a caller-supplied path goes through [`PathGuard`]. Paths from chat text, file contents or
//! tool arguments are **untrusted**: an AI tool response must never make the app read or write an arbitrary location.
//!
//! Only paths inside an explicit scope pass: files the user picked or dropped this session, and the app data
//! directory. Existing paths are canonicalized (symlinks followed), so a symlink inside app data pointing out is
//! rejected; for paths that do not exist yet, the nearest existing ancestor is canonicalized and the rest re-attached,
//! so a symlinked parent cannot redirect a write. The actual I/O is descriptor-relative and no-follow; canonicalizing
//! is not a substitute for race-resistant access.
//!
//! The application layer's lexical pre-check (`src/Application/Security/Paths/PathPolicy.ts`) comes first; this guard
//! is authoritative and the only one that touches the file system.

use std::path::{Component, Path, PathBuf};

use super::error::{CommandError, SecurityError};

#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash)]
pub enum ScopeKind {
    AppData,
}

#[derive(Debug, Default)]
pub struct PathGuard {
    app_data_dir: Option<PathBuf>,
}

impl PathGuard {
    pub fn new(app_data_dir: Option<PathBuf>) -> Self {
        Self {
            app_data_dir: app_data_dir.and_then(|path| canonicalize_existing(&path).ok()),
        }
    }

    /// No other path is ever admitted this way.
    pub fn admit_user_selected_file(&self, path: PathBuf) -> Result<PathBuf, CommandError> {
        resolve_candidate(&path)
    }

    /// Absolute paths and parent traversal are rejected; the result stays inside the app directory.
    pub fn authorize_app_relative(
        &self,
        relative: &str,
        operation: &str,
        kind: ScopeKind,
    ) -> Result<PathBuf, CommandError> {
        let root = match kind {
            ScopeKind::AppData => self.app_data_dir.as_ref(),
        };
        let root = root.ok_or_else(|| {
            CommandError::service(format!(
                "{operation}: app data/cache directory is not initialized"
            ))
        })?;

        if relative.as_bytes().contains(&0) {
            return Err(SecurityError::path_outside_scope(
                operation,
                relative,
                "path contains a NUL byte",
            )
            .into());
        }
        let raw = PathBuf::from(relative);
        if raw.is_absolute() {
            return Err(SecurityError::path_outside_scope(
                operation,
                relative,
                "app-owned access requires a relative path",
            )
            .into());
        }
        if raw.components().any(|component| {
            matches!(
                component,
                Component::ParentDir | Component::RootDir | Component::Prefix(_)
            )
        }) {
            return Err(SecurityError::path_outside_scope(
                operation,
                relative,
                "app-owned path escapes the app directory",
            )
            .into());
        }

        let candidate = root.join(raw);
        let resolved = resolve_candidate(&candidate)?;
        if !resolved.starts_with(root) {
            return Err(SecurityError::path_outside_scope(
                operation,
                relative,
                "app-owned path resolved outside the app directory",
            )
            .into());
        }

        Ok(resolved)
    }
}

fn canonicalize_existing(path: &Path) -> Result<PathBuf, CommandError> {
    std::fs::canonicalize(path).map_err(|error| {
        CommandError::service(format!("cannot canonicalize {}: {error}", path.display()))
    })
}

/// Non-existing paths (save targets): the nearest existing ancestor is canonicalized and the rest re-attached. `..` in
/// the missing suffix cannot happen: callers reject it before this point.
fn resolve_candidate(path: &Path) -> Result<PathBuf, CommandError> {
    match std::fs::symlink_metadata(path) {
        Ok(_) => return canonicalize_existing(path),
        Err(error) if error.kind() != std::io::ErrorKind::NotFound => {
            return Err(CommandError::service(format!(
                "cannot inspect {}: {error}",
                path.display()
            )))
        }
        Err(_) => {}
    }

    let mut missing: Vec<std::ffi::OsString> = Vec::new();
    let mut ancestor = path;
    loop {
        match std::fs::symlink_metadata(ancestor) {
            Ok(_) => break,
            Err(error) if error.kind() == std::io::ErrorKind::NotFound => {}
            Err(error) => {
                return Err(CommandError::service(format!(
                    "cannot inspect {}: {error}",
                    ancestor.display()
                )))
            }
        }
        let name = ancestor.file_name().ok_or_else(|| {
            CommandError::service(format!(
                "path {} has no resolvable ancestor",
                path.display()
            ))
        })?;
        missing.push(name.to_os_string());
        ancestor = ancestor.parent().ok_or_else(|| {
            CommandError::service(format!(
                "path {} has no resolvable ancestor",
                path.display()
            ))
        })?;
    }

    let mut resolved = canonicalize_existing(ancestor)?;
    for component in missing.iter().rev() {
        resolved.push(component);
    }
    Ok(resolved)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::security::error::SecurityErrorCode;

    struct TempDir(PathBuf);

    impl TempDir {
        fn new(tag: &str) -> Self {
            let dir = std::env::temp_dir().join(format!(
                "droppy-path-guard-{tag}-{}-{}",
                std::process::id(),
                std::time::SystemTime::now()
                    .duration_since(std::time::UNIX_EPOCH)
                    .unwrap()
                    .as_nanos()
            ));
            std::fs::create_dir_all(&dir).expect("temp dir must be creatable");
            TempDir(dir)
        }

        fn path(&self) -> &Path {
            &self.0
        }
    }

    impl Drop for TempDir {
        fn drop(&mut self) {
            let _ = std::fs::remove_dir_all(&self.0);
        }
    }

    fn assert_outside_scope(result: Result<PathBuf, CommandError>) {
        match result {
            Err(CommandError::Security(security)) => {
                assert_eq!(security.code, SecurityErrorCode::PathOutsideScope);
            }
            other => panic!("expected path.outside_scope, got {other:?}"),
        }
    }

    #[test]
    fn app_relative_rejects_absolute_and_traversal() {
        let dir = TempDir::new("appdata");
        let guard = PathGuard::new(Some(dir.path().to_path_buf()));

        assert_outside_scope(guard.authorize_app_relative(
            "/etc/passwd",
            "appdata.read",
            ScopeKind::AppData,
        ));
        assert_outside_scope(guard.authorize_app_relative(
            "../escape.txt",
            "appdata.read",
            ScopeKind::AppData,
        ));
        assert_outside_scope(guard.authorize_app_relative(
            "a/b/../../escape.txt",
            "appdata.read",
            ScopeKind::AppData,
        ));

        let resolved = guard
            .authorize_app_relative("recents/notes.json", "appdata.read", ScopeKind::AppData)
            .expect("relative app path must be allowed");
        // The guard canonicalizes its roots; on Windows that adds a `\\?\` prefix, so the expected path is canonicalized
        // too.
        let root = std::fs::canonicalize(dir.path()).expect("temp dir must canonicalize");
        assert_eq!(resolved, root.join("recents").join("notes.json"));
    }

    #[test]
    fn app_relative_rejects_nul() {
        let dir = TempDir::new("appdata-nul");
        let guard = PathGuard::new(Some(dir.path().to_path_buf()));
        assert_outside_scope(guard.authorize_app_relative(
            "a\0b",
            "appdata.read",
            ScopeKind::AppData,
        ));
    }

    #[cfg(unix)]
    #[test]
    fn app_relative_rejects_a_symlinked_file_outside_the_app_directory() {
        use std::os::unix::fs::symlink;

        let app_data = TempDir::new("appdata-symlink-file");
        let outside = TempDir::new("appdata-symlink-file-outside");
        let secret = outside.path().join("secret.json");
        std::fs::write(&secret, "secret").unwrap();
        symlink(&secret, app_data.path().join("settings.json")).unwrap();

        let guard = PathGuard::new(Some(app_data.path().to_path_buf()));
        assert_outside_scope(guard.authorize_app_relative(
            "settings.json",
            "appdata.read",
            ScopeKind::AppData,
        ));
    }

    #[cfg(unix)]
    #[test]
    fn app_relative_rejects_a_symlinked_parent_outside_the_app_directory() {
        use std::os::unix::fs::symlink;

        let app_data = TempDir::new("appdata-symlink-parent");
        let outside = TempDir::new("appdata-symlink-parent-outside");
        std::fs::write(outside.path().join("secret.json"), "secret").unwrap();
        symlink(outside.path(), app_data.path().join("cache")).unwrap();

        let guard = PathGuard::new(Some(app_data.path().to_path_buf()));
        assert_outside_scope(guard.authorize_app_relative(
            "cache/secret.json",
            "appdata.read",
            ScopeKind::AppData,
        ));
    }

    #[cfg(unix)]
    #[test]
    fn app_relative_rejects_a_symlinked_write_parent_outside_the_app_directory() {
        use std::os::unix::fs::symlink;

        let app_data = TempDir::new("appdata-write-symlink-parent");
        let outside = TempDir::new("appdata-write-symlink-parent-outside");
        symlink(outside.path(), app_data.path().join("exports")).unwrap();

        let guard = PathGuard::new(Some(app_data.path().to_path_buf()));
        assert_outside_scope(guard.authorize_app_relative(
            "exports/new.json",
            "appdata.write",
            ScopeKind::AppData,
        ));
    }
}
