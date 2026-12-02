//! The Start menu's apps as `shell:AppsFolder` lists them (desktop and Store alike), started through
//! `ShellExecuteExW`. Both run on a thread of their own in a single-threaded apartment, as the shell asks.

use windows::core::{HSTRING, PCWSTR, PWSTR};
use windows::Win32::Foundation::CloseHandle;
use windows::Win32::System::Com::{
    CoInitializeEx, CoTaskMemFree, CoUninitialize, COINIT_APARTMENTTHREADED, COINIT_DISABLE_OLE1DDE,
};
use windows::Win32::System::Threading::GetProcessId;
use windows::Win32::UI::Shell::{
    BHID_EnumItems, FOLDERID_AppsFolder, IEnumShellItems, IShellItem, SHGetKnownFolderItem,
    ShellExecuteExW, KF_FLAG_DEFAULT, SEE_MASK_FLAG_NO_UI, SEE_MASK_NOASYNC,
    SEE_MASK_NOCLOSEPROCESS, SHELLEXECUTEINFOW, SIGDN, SIGDN_NORMALDISPLAY,
    SIGDN_PARENTRELATIVEPARSING,
};
use windows::Win32::UI::WindowsAndMessaging::SW_SHOWNORMAL;

use crate::desktop::programs::{Opening, Program, Target};

pub fn programs() -> Result<Vec<Program>, String> {
    in_apartment(|| unsafe {
        let folder: IShellItem = SHGetKnownFolderItem(&FOLDERID_AppsFolder, KF_FLAG_DEFAULT, None)
            .map_err(|error| format!("the Start menu's programs cannot be read: {error}"))?;
        let items: IEnumShellItems = folder
            .BindToHandler(None, &BHID_EnumItems)
            .map_err(|error| format!("the Start menu's programs cannot be read: {error}"))?;
        let mut found = Vec::new();

        loop {
            let mut item = [None];
            let mut fetched = 0u32;

            if items.Next(&mut item, Some(&mut fetched)).is_err() || fetched == 0 {
                break;
            }

            let Some(item) = item[0].take() else {
                break;
            };

            if let (Some(name), Some(id)) = (
                display(&item, SIGDN_NORMALDISPLAY),
                display(&item, SIGDN_PARENTRELATIVEPARSING),
            ) {
                found.push(Program { name, id });
            }
        }

        Ok(found)
    })
}

/// The started process's id when the shell tells it (a Store app, started by the shell itself, has none).
pub fn open(what: &Opening) -> Result<Option<u32>, String> {
    let file = match &what.target {
        Target::Program(program) => format!("shell:AppsFolder\\{}", program.id),
        Target::Path(path) => path.clone(),
    };
    let named = what.named();
    let args = what.args.clone();
    let cwd = what.cwd.clone();

    in_apartment(move || {
        let file = HSTRING::from(file.as_str());
        let args = args.map(|args| HSTRING::from(args.as_str()));
        let cwd = cwd.map(|cwd| HSTRING::from(cwd.as_str()));
        let wide = |text: &Option<HSTRING>| {
            text.as_ref()
                .map_or(PCWSTR::null(), |text| PCWSTR(text.as_ptr()))
        };
        let mut info = SHELLEXECUTEINFOW {
            cbSize: size_of::<SHELLEXECUTEINFOW>() as u32,
            fMask: SEE_MASK_NOCLOSEPROCESS | SEE_MASK_FLAG_NO_UI | SEE_MASK_NOASYNC,
            lpFile: PCWSTR(file.as_ptr()),
            lpParameters: wide(&args),
            lpDirectory: wide(&cwd),
            nShow: SW_SHOWNORMAL.0,
            ..Default::default()
        };

        unsafe { ShellExecuteExW(&mut info) }
            .map_err(|error| format!("Windows could not start {named}: {}", error.message()))?;

        if info.hProcess.is_invalid() {
            return Ok(None);
        }

        let process = unsafe { GetProcessId(info.hProcess) };
        let _ = unsafe { CloseHandle(info.hProcess) };

        Ok((process != 0).then_some(process))
    })
}

fn display(item: &IShellItem, how: SIGDN) -> Option<String> {
    unsafe {
        let name: PWSTR = item.GetDisplayName(how).ok()?;
        let text = name.to_string().ok();
        CoTaskMemFree(Some(name.0 as *const _));

        text.filter(|text| !text.trim().is_empty())
    }
}

/// COM in a single-threaded apartment, as the shell's objects want it.
fn in_apartment<T: Send + 'static>(
    work: impl FnOnce() -> Result<T, String> + Send + 'static,
) -> Result<T, String> {
    std::thread::Builder::new()
        .name("droppy-shell".into())
        .spawn(move || {
            let initialized =
                unsafe { CoInitializeEx(None, COINIT_APARTMENTTHREADED | COINIT_DISABLE_OLE1DDE) }
                    .is_ok();
            let done = work();

            if initialized {
                unsafe { CoUninitialize() };
            }

            done
        })
        .map_err(|error| error.to_string())?
        .join()
        .map_err(|_| "the shell's thread failed".to_string())?
}
