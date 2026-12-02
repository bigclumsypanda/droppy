//! The path guard says whether a path is authorized, but a canonicalized string is not a safe file handle: another
//! process can replace a component with a symlink between authorization and I/O. On Unix, directories are therefore
//! walked from a pinned descriptor, symlinks refused, and reads/renames done relative to it.

use std::fs::File;
use std::io::{self, Read};
use std::path::Path;

const TEMP_NAME_ATTEMPTS: usize = 32;
const TEMP_RANDOM_BYTES: usize = 16;

/// Without following a final symlink. The size is the bytes read from the opened handle.
pub fn read_text_file(path: &Path, max_bytes: Option<u64>) -> io::Result<(String, u64)> {
    let (bytes, size) = read_binary_file(path, max_bytes)?;
    let content = String::from_utf8(bytes).map_err(|error| {
        io::Error::new(
            io::ErrorKind::InvalidData,
            format!("file is not valid UTF-8: {error}"),
        )
    })?;
    Ok((content, size))
}

/// Without following a final symlink, bounded by `max_bytes`. The size is the bytes read from the opened handle.
pub fn read_binary_file(path: &Path, max_bytes: Option<u64>) -> io::Result<(Vec<u8>, u64)> {
    #[cfg(unix)]
    {
        unix::read_binary_file(path, max_bytes)
    }

    #[cfg(windows)]
    {
        windows::read_binary_file(path, max_bytes)
    }

    #[cfg(not(any(unix, windows)))]
    {
        portable::read_binary_file(path, max_bytes)
    }
}

/// The temporary name comes from OS randomness with exclusive create. On Unix both the temporary file and the rename
/// are relative to a securely opened parent, so a path swap cannot redirect the write outside the authorized
/// directory.
pub fn atomic_write(path: &Path, data: &[u8]) -> io::Result<()> {
    #[cfg(unix)]
    {
        unix::atomic_write(path, data)
    }

    #[cfg(windows)]
    {
        windows::atomic_write(path, data)
    }

    #[cfg(not(any(unix, windows)))]
    {
        portable::atomic_write(path, data)
    }
}

/// Without following symlinked components where descriptor-relative directory operations exist.
pub fn ensure_directory(path: &Path) -> io::Result<()> {
    #[cfg(unix)]
    {
        unix::ensure_directory(path)
    }

    #[cfg(windows)]
    {
        windows::ensure_directory(path)
    }

    #[cfg(not(any(unix, windows)))]
    {
        portable::ensure_directory(path)
    }
}

#[allow(clippy::io_other_error)]
fn random_temp_name() -> io::Result<String> {
    let mut random = [0_u8; TEMP_RANDOM_BYTES];
    getrandom::fill(&mut random).map_err(|error| {
        io::Error::new(
            io::ErrorKind::Other,
            format!("operating-system randomness unavailable: {error}"),
        )
    })?;

    const HEX: &[u8; 16] = b"0123456789abcdef";
    let mut name = String::with_capacity(9 + TEMP_RANDOM_BYTES * 2 + 4);
    name.push_str(".droppy-");
    for byte in random {
        name.push(HEX[(byte >> 4) as usize] as char);
        name.push(HEX[(byte & 0x0f) as usize] as char);
    }
    name.push_str(".tmp");
    Ok(name)
}

fn read_bytes_from_file(mut file: File, max_bytes: Option<u64>) -> io::Result<(Vec<u8>, u64)> {
    if let Some(limit) = max_bytes {
        if file.metadata()?.len() > limit {
            return Err(io::Error::new(
                io::ErrorKind::InvalidData,
                format!("file exceeds the {limit} byte read limit"),
            ));
        }
    }

    let mut bytes = Vec::new();
    match max_bytes {
        Some(limit) => {
            file.take(limit.saturating_add(1)).read_to_end(&mut bytes)?;
            if bytes.len() as u64 > limit {
                return Err(io::Error::new(
                    io::ErrorKind::InvalidData,
                    format!("file exceeds the {limit} byte read limit"),
                ));
            }
        }
        None => {
            file.read_to_end(&mut bytes)?;
        }
    }

    let size = bytes.len() as u64;
    Ok((bytes, size))
}

/// For tests: on macOS `/var` is a link to `/private/var`, and the descriptor walk refuses to follow links.
#[cfg(test)]
pub fn real_temp_dir() -> std::path::PathBuf {
    let dir = std::env::temp_dir();

    #[cfg(target_os = "macos")]
    if let Ok(real) = dir.canonicalize() {
        return real;
    }

    dir
}

mod open_url;
#[cfg(not(any(unix, windows)))]
mod portable;
#[cfg(test)]
mod tests;
#[cfg(unix)]
mod unix;
#[cfg(windows)]
mod windows;

pub use open_url::open_in_browser;
