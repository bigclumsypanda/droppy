use super::{random_temp_name, read_bytes_from_file, TEMP_NAME_ATTEMPTS};
use std::ffi::{CString, OsStr};
use std::fs::File;
use std::io::{self, Write};
use std::os::fd::{AsRawFd, FromRawFd, RawFd};
use std::os::unix::ffi::OsStrExt;
use std::path::{Component, Path};

const DIRECTORY_FLAGS: i32 =
    libc::O_RDONLY | libc::O_DIRECTORY | libc::O_NOFOLLOW | libc::O_CLOEXEC;
const READ_FLAGS: i32 = libc::O_RDONLY | libc::O_NOFOLLOW | libc::O_CLOEXEC;
const TEMP_FLAGS: i32 =
    libc::O_WRONLY | libc::O_CREAT | libc::O_EXCL | libc::O_NOFOLLOW | libc::O_CLOEXEC;

fn invalid_path(message: impl Into<String>) -> io::Error {
    io::Error::new(io::ErrorKind::InvalidInput, message.into())
}

fn component_name(component: &OsStr) -> io::Result<CString> {
    CString::new(component.as_bytes())
        .map_err(|_| invalid_path("path component contains a NUL byte"))
}

fn file_from_fd(fd: RawFd) -> File {
    // SAFETY: callers only pass file descriptors returned by a successful
    // libc open/openat call, transferring ownership to the File.
    unsafe { File::from_raw_fd(fd) }
}

fn open_root_directory() -> io::Result<File> {
    let root = CString::new("/").expect("literal root has no NUL");
    // SAFETY: `root` is a valid NUL-terminated path and the flags are
    // constant. A successful descriptor is owned by the returned File.
    let fd = unsafe { libc::open(root.as_ptr(), DIRECTORY_FLAGS, 0) };
    if fd < 0 {
        Err(io::Error::last_os_error())
    } else {
        Ok(file_from_fd(fd))
    }
}

fn open_at(parent: RawFd, name: &OsStr, flags: i32, mode: libc::mode_t) -> io::Result<File> {
    let name = component_name(name)?;
    // SAFETY: `parent` is an open directory descriptor owned by a live
    // File, and `name` is a valid NUL-terminated component. `mode` is
    // widened to `c_uint` because C variadic arguments undergo default
    // argument promotion.
    let fd = unsafe { libc::openat(parent, name.as_ptr(), flags, mode as libc::c_uint) };
    if fd < 0 {
        Err(io::Error::last_os_error())
    } else {
        Ok(file_from_fd(fd))
    }
}

pub(super) fn open_directory(path: &Path, create_missing: bool) -> io::Result<File> {
    if !path.is_absolute() {
        return Err(invalid_path(
            "secure directory access requires an absolute path",
        ));
    }

    let mut directory = open_root_directory()?;
    for component in path.components() {
        let name = match component {
            Component::RootDir | Component::CurDir => continue,
            Component::Normal(name) => name,
            Component::ParentDir => {
                return Err(invalid_path("secure directory access rejects '..'"))
            }
            Component::Prefix(_) => return Err(invalid_path("unsupported path prefix")),
        };

        let next = match open_at(directory.as_raw_fd(), name, DIRECTORY_FLAGS, 0) {
            Ok(next) => next,
            Err(error) if create_missing && error.kind() == io::ErrorKind::NotFound => {
                let name_c = component_name(name)?;
                // SAFETY: the parent descriptor is open and `name` is a
                // validated component. A concurrent creator is handled by
                // reopening the component with O_NOFOLLOW below.
                let result =
                    unsafe { libc::mkdirat(directory.as_raw_fd(), name_c.as_ptr(), 0o700) };
                if result < 0 {
                    let mkdir_error = io::Error::last_os_error();
                    if mkdir_error.kind() != io::ErrorKind::AlreadyExists {
                        return Err(mkdir_error);
                    }
                }
                open_at(directory.as_raw_fd(), name, DIRECTORY_FLAGS, 0)?
            }
            Err(error) => return Err(error),
        };
        directory = next;
    }
    Ok(directory)
}

fn parent_directory(path: &Path, create_missing: bool) -> io::Result<(File, CString)> {
    let name = path
        .file_name()
        .ok_or_else(|| invalid_path("target path has no file name"))?;
    let parent = path.parent().unwrap_or_else(|| Path::new("/"));
    let directory = open_directory(parent, create_missing)?;
    Ok((directory, component_name(name)?))
}

fn open_read_file(path: &Path) -> io::Result<File> {
    let (directory, name) = parent_directory(path, false)?;
    // SAFETY: `directory` remains alive while openat resolves the final
    // component, and O_NOFOLLOW prevents a final symlink from being opened.
    let fd = unsafe { libc::openat(directory.as_raw_fd(), name.as_ptr(), READ_FLAGS, 0) };
    if fd < 0 {
        Err(io::Error::last_os_error())
    } else {
        Ok(file_from_fd(fd))
    }
}

/// `pub(super)` so the regression test can plant a symlink at the exact temporary name.
pub(super) fn create_temp_file(parent: &File, name: &OsStr) -> io::Result<File> {
    open_at(parent.as_raw_fd(), name, TEMP_FLAGS, 0o600)
}

fn unlink_temp(parent: &File, name: &CString) {
    // SAFETY: `parent` is an open directory and `name` is a valid child
    // component. Failure is intentionally ignored during cleanup.
    unsafe {
        libc::unlinkat(parent.as_raw_fd(), name.as_ptr(), 0);
    }
}

fn rename_temp(parent: &File, temp: &CString, target: &CString) -> io::Result<()> {
    // SAFETY: both names are child components of the same open directory;
    // renameat replaces the target entry itself and never follows a target
    // symlink.
    let result = unsafe {
        libc::renameat(
            parent.as_raw_fd(),
            temp.as_ptr(),
            parent.as_raw_fd(),
            target.as_ptr(),
        )
    };
    if result < 0 {
        return Err(io::Error::last_os_error());
    }

    // Persist the directory entry update where the platform supports it.
    // A failure is reported rather than pretending the durable commit
    // completed successfully.
    // SAFETY: `parent` is an open directory descriptor.
    let result = unsafe { libc::fsync(parent.as_raw_fd()) };
    if result < 0 {
        return Err(io::Error::last_os_error());
    }
    Ok(())
}

pub(super) fn read_binary_file(path: &Path, max_bytes: Option<u64>) -> io::Result<(Vec<u8>, u64)> {
    let file = open_read_file(path)?;
    read_bytes_from_file(file, max_bytes)
}

pub(super) fn atomic_write(path: &Path, data: &[u8]) -> io::Result<()> {
    // A vanished parent directory must fail (structured not_found) rather than be silently recreated over a deleted
    // project.
    let (parent, target) = parent_directory(path, false)?;

    for _ in 0..TEMP_NAME_ATTEMPTS {
        let temp = random_temp_name()?;
        let temp_os = OsStr::new(&temp);
        let temp_name = component_name(temp_os)?;
        let mut file = match create_temp_file(&parent, temp_os) {
            Ok(file) => file,
            Err(error) if error.kind() == io::ErrorKind::AlreadyExists => continue,
            Err(error) => return Err(error),
        };

        let result = (|| {
            file.write_all(data)?;
            file.sync_all()?;
            drop(file);
            rename_temp(&parent, &temp_name, &target)
        })();

        if result.is_err() {
            unlink_temp(&parent, &temp_name);
        }
        return result;
    }

    Err(io::Error::new(
        io::ErrorKind::AlreadyExists,
        "could not allocate a unique temporary file name",
    ))
}

pub(super) fn ensure_directory(path: &Path) -> io::Result<()> {
    open_directory(path, true).map(|_| ())
}
