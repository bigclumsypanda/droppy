//! User Interface Privilege Isolation: Windows keeps a program's clicks, keys and UI Automation actions out of the
//! windows of one with a higher integrity level (run as administrator, or the system's own). Droppy can still see
//! such a window; it cannot act in it.

use std::ffi::c_void;

use windows::Win32::Foundation::{CloseHandle, E_ACCESSDENIED, HANDLE, HWND, POINT};
use windows::Win32::Security::{
    GetSidSubAuthority, GetSidSubAuthorityCount, GetTokenInformation, TokenIntegrityLevel,
    TOKEN_MANDATORY_LABEL, TOKEN_QUERY,
};
use windows::Win32::System::Threading::{
    GetCurrentProcess, OpenProcess, OpenProcessToken, PROCESS_QUERY_LIMITED_INFORMATION,
};
use windows::Win32::UI::WindowsAndMessaging::{
    GetAncestor, GetWindowThreadProcessId, WindowFromPoint, GA_ROOT,
};

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum Level {
    /// Medium is 0x2000 (a program the user started), high 0x3000 (as administrator), system 0x4000.
    Known(u32),
    /// The program keeps its token from Droppy: only one with more rights does.
    Guarded,
    /// The program ended, or it is not Droppy's to ask about.
    Unknown,
}

pub fn above_us(window: HWND) -> bool {
    let mut process = 0u32;
    unsafe { GetWindowThreadProcessId(window, Some(&mut process)) };

    if process == 0 {
        return false;
    }

    let Level::Known(own) = level(unsafe { GetCurrentProcess() }) else {
        return false;
    };

    let Ok(handle) = (unsafe { OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, false, process) })
    else {
        return false;
    };

    let theirs = level(handle);
    let _ = unsafe { CloseHandle(handle) };

    outranks(theirs, own)
}

/// Physical pixels of the desktop: the window a click there goes to.
pub fn window_at(point: (i32, i32)) -> Option<HWND> {
    let child = unsafe {
        WindowFromPoint(POINT {
            x: point.0,
            y: point.1,
        })
    };

    if child.is_invalid() {
        return None;
    }

    let root = unsafe { GetAncestor(child, GA_ROOT) };

    Some(if root.is_invalid() { child } else { root })
}

fn outranks(theirs: Level, own: u32) -> bool {
    match theirs {
        Level::Known(level) => level > own,
        Level::Guarded => true,
        Level::Unknown => false,
    }
}

fn level(process: HANDLE) -> Level {
    let mut token = HANDLE::default();

    if let Err(error) = unsafe { OpenProcessToken(process, TOKEN_QUERY, &mut token) } {
        return if error.code() == E_ACCESSDENIED {
            Level::Guarded
        } else {
            Level::Unknown
        };
    }

    let level = integrity(token);
    let _ = unsafe { CloseHandle(token) };

    level.map_or(Level::Unknown, Level::Known)
}

fn integrity(token: HANDLE) -> Option<u32> {
    let mut length = 0u32;
    // Asked with no room first: the answer is how much it needs.
    let _ = unsafe { GetTokenInformation(token, TokenIntegrityLevel, None, 0, &mut length) };

    if (length as usize) < size_of::<TOKEN_MANDATORY_LABEL>() {
        return None;
    }

    // Kept in u64s so the label at its start is aligned.
    let mut buffer = vec![0u64; (length as usize).div_ceil(size_of::<u64>())];

    unsafe {
        GetTokenInformation(
            token,
            TokenIntegrityLevel,
            Some(buffer.as_mut_ptr() as *mut c_void),
            length,
            &mut length,
        )
        .ok()?;

        let label = &*(buffer.as_ptr() as *const TOKEN_MANDATORY_LABEL);
        let sid = label.Label.Sid;

        if sid.is_invalid() {
            return None;
        }

        let count = *GetSidSubAuthorityCount(sid);

        if count == 0 {
            return None;
        }

        // The level is the last sub-authority of the label's SID (S-1-16-12288 is high).
        Some(*GetSidSubAuthority(sid, u32::from(count) - 1))
    }
}

#[cfg(test)]
mod tests {
    use super::{level, outranks, Level};
    use windows::Win32::System::Threading::GetCurrentProcess;

    #[test]
    fn only_a_higher_or_guarded_program_outranks_droppy() {
        let medium = 0x2000;

        assert!(outranks(Level::Known(0x3000), medium));
        assert!(outranks(Level::Guarded, medium));
        assert!(!outranks(Level::Known(medium), medium));
        assert!(!outranks(Level::Known(0x1000), medium));
        assert!(!outranks(Level::Unknown, medium));
        // Droppy run as administrator is not kept out of another program run so.
        assert!(!outranks(Level::Known(0x3000), 0x3000));
    }

    #[test]
    fn reads_its_own_integrity_level() {
        let Level::Known(own) = level(unsafe { GetCurrentProcess() }) else {
            panic!("the test's own token should be readable");
        };

        assert!((0x1000..=0x4000).contains(&own), "{own:#x}");
    }
}
