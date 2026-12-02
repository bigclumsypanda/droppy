//! The hardware on Windows: the GPUs from DXGI, in the order DirectML
//! numbers them, whether each is built into the CPU from DXCore, and
//! the CPU's name from the registry.

use windows::Win32::Foundation::LUID;
use windows::Win32::Graphics::DXCore::{
    DXCoreCreateAdapterFactory, IDXCoreAdapter, IDXCoreAdapterFactory, IsIntegrated,
};
use windows::Win32::Graphics::Dxgi::{
    CreateDXGIFactory1, IDXGIFactory1, DXGI_ADAPTER_FLAG_SOFTWARE,
};
use windows::Win32::System::SystemInformation::{GlobalMemoryStatusEx, MEMORYSTATUSEX};

use super::{threads, unique_keys, Cpu, Gpu, Graphics, Hardware, Vendor};

/// The Basic Render Driver: software, not a card.
const MICROSOFT: u32 = 0x1414;

/// A card reporting less memory of its own than this, when DXCore could not be asked, is taken for one built into the
/// CPU (a Ryzen's Radeon reports 0.5 GB, Intel's graphics 128 MB).
const INTEGRATED_MEMORY_MB: u64 = 1024;

pub struct WindowsGraphics;

impl Graphics for WindowsGraphics {
    fn hardware(&self) -> Hardware {
        let mut cards = cards().unwrap_or_default();
        unique_keys(&mut cards);

        Hardware {
            cpu: Cpu {
                name: cpu_name().unwrap_or_else(|| "CPU".into()),
                threads: threads(),
                memory_mb: memory_mb(),
            },
            cards,
        }
    }
}

fn cards() -> windows::core::Result<Vec<Gpu>> {
    // SAFETY: DXGI and DXCore are asked for plain descriptions; nothing is kept past this call.
    unsafe {
        let factory: IDXGIFactory1 = CreateDXGIFactory1()?;
        let core: Option<IDXCoreAdapterFactory> = DXCoreCreateAdapterFactory().ok();
        let mut cards = Vec::new();
        let mut index = 0;

        while let Ok(adapter) = factory.EnumAdapters1(index) {
            let place = index;
            index += 1;

            let Ok(desc) = adapter.GetDesc1() else {
                continue;
            };

            if desc.Flags & DXGI_ADAPTER_FLAG_SOFTWARE.0 as u32 != 0 || desc.VendorId == MICROSOFT {
                continue;
            }

            let length = desc
                .Description
                .iter()
                .position(|unit| *unit == 0)
                .unwrap_or(desc.Description.len());
            let name = String::from_utf16_lossy(&desc.Description[..length])
                .trim()
                .to_string();
            let memory_mb = desc.DedicatedVideoMemory as u64 / 1_048_576;
            let integrated = core
                .as_ref()
                .and_then(|core| integrated(core, &desc.AdapterLuid))
                .unwrap_or(memory_mb < INTEGRATED_MEMORY_MB);

            cards.push(Gpu {
                key: format!("{:04x}-{:04x}", desc.VendorId, desc.DeviceId),
                name,
                vendor: Vendor::of_pci(desc.VendorId),
                memory_mb: if integrated {
                    memory_mb.max(shared_share())
                } else {
                    memory_mb
                },
                integrated,
                adapter: Some(place),
            });
        }

        Ok(cards)
    }
}

unsafe fn integrated(core: &IDXCoreAdapterFactory, luid: &LUID) -> Option<bool> {
    // SAFETY: the property is one byte, read into one.
    unsafe {
        let adapter: IDXCoreAdapter = core.GetAdapterByLuid(luid).ok()?;
        let mut value = 0_u8;
        adapter
            .GetProperty(IsIntegrated, 1, (&mut value as *mut u8).cast())
            .ok()?;

        Some(value != 0)
    }
}

/// Half of it, as Windows allows.
fn shared_share() -> u64 {
    memory_mb() / 2
}

fn memory_mb() -> u64 {
    let mut status = MEMORYSTATUSEX {
        dwLength: std::mem::size_of::<MEMORYSTATUSEX>() as u32,
        ..Default::default()
    };

    // SAFETY: the structure is sized as the call expects.
    match unsafe { GlobalMemoryStatusEx(&mut status) } {
        Ok(()) => status.ullTotalPhys / 1_048_576,
        Err(_) => 0,
    }
}

fn cpu_name() -> Option<String> {
    let key = windows_registry::LOCAL_MACHINE
        .open(r"HARDWARE\DESCRIPTION\System\CentralProcessor\0")
        .ok()?;
    let name = key.get_string("ProcessorNameString").ok()?;
    let name = name.split_whitespace().collect::<Vec<_>>().join(" ");

    (!name.is_empty()).then_some(name)
}
