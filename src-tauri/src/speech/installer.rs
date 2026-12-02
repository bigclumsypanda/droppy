//! Downloaded and unpacked in `.partial/`; only a complete model is moved into `<root>/<id>`, so a model folder is
//! never half written.

use std::fs::File;
use std::io::{BufReader, Write};
use std::path::{Path, PathBuf};

use tauri_plugin_http::reqwest;

use super::catalog::{release_url, ModelSource, RemoteFile, SpeechModelEntry};
use super::runtimes::files::RuntimeFiles;

#[derive(Debug, Clone, Copy, serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub struct InstallProgress {
    pub received: u64,
    /// `None` when the server does not say.
    pub total: Option<u64>,
    pub unpacking: bool,
}

#[derive(Debug, Clone)]
pub struct ModelFolders {
    root: PathBuf,
}

impl ModelFolders {
    pub fn new(root: PathBuf) -> Self {
        Self { root }
    }

    /// It may not exist.
    pub fn model_dir(&self, id: &str) -> PathBuf {
        self.root.join(id)
    }

    pub fn is_installed(&self, id: &str) -> bool {
        self.model_dir(id).is_dir()
    }

    pub fn remove(&self, id: &str) -> std::io::Result<()> {
        let dir = self.model_dir(id);

        if dir.is_dir() {
            std::fs::remove_dir_all(dir)?;
        }

        Ok(())
    }

    /// Also earlier versions' downloads nothing can load or remove any more, and what interrupted installs left. Answers
    /// the removed names.
    pub fn prune(&self, known: &[&str]) -> Vec<String> {
        let Ok(entries) = std::fs::read_dir(&self.root) else {
            return Vec::new();
        };
        let mut removed = Vec::new();

        for entry in entries.flatten() {
            let name = entry.file_name().to_string_lossy().into_owned();
            let is_dir = entry.file_type().is_ok_and(|kind| kind.is_dir());

            if !is_dir || known.contains(&name.as_str()) {
                continue;
            }

            if std::fs::remove_dir_all(entry.path()).is_ok() && name != PARTIAL_DIR {
                removed.push(name);
            }
        }

        removed
    }

    fn partial_dir(&self) -> PathBuf {
        self.root.join(PARTIAL_DIR)
    }
}

const PARTIAL_DIR: &str = ".partial";

pub async fn install(
    folders: &ModelFolders,
    entry: &SpeechModelEntry,
    progress: impl Fn(InstallProgress),
) -> Result<(), String> {
    let partial = folders.partial_dir();
    let work = partial.join(entry.id);

    std::fs::create_dir_all(&partial)
        .map_err(|error| format!("cannot prepare the download folder: {error}"))?;
    let _ = std::fs::remove_dir_all(&work);

    match entry.source {
        ModelSource::Archive(file) => {
            let download = partial.join(file);
            fetch(&release_url(entry, file), &download, &progress).await?;
            progress(unpacking(&download));

            let unpack_into = work.clone();
            let unpack_from = download.clone();
            tauri::async_runtime::spawn_blocking(move || unpack(&unpack_from, &unpack_into))
                .await
                .map_err(|error| format!("unpacking stopped: {error}"))??;
            let _ = std::fs::remove_file(&download);
        }
        ModelSource::File(file) => {
            std::fs::create_dir_all(&work)
                .map_err(|error| format!("cannot keep {file}: {error}"))?;
            fetch(&release_url(entry, file), &work.join(file), &progress).await?;
        }
        ModelSource::Files(files) => fetch_all(entry.size_mb, files, &work, &progress).await?,
    }

    let content = single_child_dir(&work).unwrap_or_else(|| work.clone());
    let target = folders.model_dir(entry.id);
    let _ = std::fs::remove_dir_all(&target);
    std::fs::rename(&content, &target)
        .map_err(|error| format!("cannot finish the install: {error}"))?;
    let _ = std::fs::remove_dir_all(&work);

    Ok(())
}

/// Into `<id>/directml`, whole or not at all.
pub async fn install_runtime_files(
    folders: &ModelFolders,
    entry: &SpeechModelEntry,
    files: &RuntimeFiles,
    progress: impl Fn(InstallProgress),
) -> Result<(), String> {
    let model = folders.model_dir(entry.id);

    if !model.is_dir() {
        return Err(format!("{} is not installed", entry.title));
    }

    let work = folders
        .partial_dir()
        .join(format!("{}-{}", entry.id, files.folder));
    let _ = std::fs::remove_dir_all(&work);
    std::fs::create_dir_all(&work)
        .map_err(|error| format!("cannot prepare the download folder: {error}"))?;
    fetch_all(files.size_mb, files.files, &work, &progress).await?;

    let target = model.join(files.folder);
    let _ = std::fs::remove_dir_all(&target);
    std::fs::rename(&work, &target).map_err(|error| format!("cannot finish the install: {error}"))
}

/// Reported as one download of the catalogue's `size_mb`.
async fn fetch_all(
    size_mb: u32,
    files: &[RemoteFile],
    work: &Path,
    progress: &impl Fn(InstallProgress),
) -> Result<(), String> {
    let total = u64::from(size_mb) << 20;
    let mut done = 0_u64;

    for file in files {
        let target = work.join(file.path);
        let folder = target.parent().unwrap_or(work);
        std::fs::create_dir_all(folder)
            .map_err(|error| format!("cannot keep {}: {error}", file.path))?;

        let before = done;
        fetch(file.url, &target, &|step: InstallProgress| {
            progress(InstallProgress {
                received: before + step.received,
                total: Some(total.max(before + step.received)),
                unpacking: false,
            });
        })
        .await?;
        done += std::fs::metadata(&target).map_or(0, |meta| meta.len());
    }

    Ok(())
}

fn unpacking(download: &Path) -> InstallProgress {
    InstallProgress {
        received: std::fs::metadata(download).map_or(0, |meta| meta.len()),
        total: None,
        unpacking: true,
    }
}

async fn fetch(
    url: &str,
    target: &Path,
    progress: &impl Fn(InstallProgress),
) -> Result<(), String> {
    let mut response = reqwest::get(url)
        .await
        .and_then(reqwest::Response::error_for_status)
        .map_err(|error| format!("cannot download {url}: {error}"))?;
    let total = response.content_length();
    let mut file =
        File::create(target).map_err(|error| format!("cannot write the download: {error}"))?;
    let mut received = 0_u64;
    let mut reported = 0_u64;

    while let Some(chunk) = response
        .chunk()
        .await
        .map_err(|error| format!("the download broke off: {error}"))?
    {
        file.write_all(&chunk)
            .map_err(|error| format!("cannot write the download: {error}"))?;
        received += chunk.len() as u64;

        // About every megabyte, so the UI is not flooded.
        if received - reported >= 1 << 20 {
            reported = received;
            progress(InstallProgress {
                received,
                total,
                unpacking: false,
            });
        }
    }

    file.flush()
        .map_err(|error| format!("cannot write the download: {error}"))?;
    progress(InstallProgress {
        received,
        total,
        unpacking: false,
    });

    Ok(())
}

fn unpack(archive: &Path, into: &Path) -> Result<(), String> {
    let file = File::open(archive).map_err(|error| format!("cannot open the download: {error}"))?;
    let decoder = bzip2::read::BzDecoder::new(BufReader::new(file));

    tar::Archive::new(decoder)
        .unpack(into)
        .map_err(|error| format!("cannot unpack the model: {error}"))
}

fn single_child_dir(dir: &Path) -> Option<PathBuf> {
    let mut entries = std::fs::read_dir(dir).ok()?.flatten();
    let only = entries.next()?;

    if entries.next().is_some() || !only.file_type().ok()?.is_dir() {
        return None;
    }

    Some(only.path())
}

#[cfg(test)]
mod tests {
    use super::ModelFolders;

    #[test]
    fn pruning_keeps_offered_models_and_removes_the_rest() {
        let root = std::env::temp_dir().join(format!("droppy-prune-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&root);

        for name in ["whisper-turbo", "gigaam-v3-ru", ".partial"] {
            std::fs::create_dir_all(root.join(name)).unwrap();
        }

        std::fs::write(root.join("notes.txt"), "kept").unwrap();
        let folders = ModelFolders::new(root.clone());

        assert_eq!(folders.prune(&["whisper-turbo"]), vec!["gigaam-v3-ru"]);
        assert!(folders.is_installed("whisper-turbo"));
        assert!(!root.join("gigaam-v3-ru").exists());
        assert!(!root.join(".partial").exists());
        assert!(root.join("notes.txt").exists());

        let _ = std::fs::remove_dir_all(&root);
    }
}
