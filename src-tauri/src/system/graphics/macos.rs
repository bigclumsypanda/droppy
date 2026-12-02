//! On an Apple chip the Mac's one card shares the computer's memory.

use std::ffi::CString;

use super::{threads, Cpu, Gpu, Graphics, Hardware, Vendor};

pub struct MacGraphics;

impl Graphics for MacGraphics {
    fn hardware(&self) -> Hardware {
        let cpu = sysctl_text("machdep.cpu.brand_string").unwrap_or_else(|| "CPU".into());
        let memory_mb = sysctl_number("hw.memsize").unwrap_or(0) / 1_048_576;
        let apple = cfg!(target_arch = "aarch64");
        let card = Gpu {
            key: if apple {
                "apple".into()
            } else {
                "metal".into()
            },
            name: if apple && cpu.starts_with("Apple") {
                format!("{cpu} GPU")
            } else {
                "This Mac's GPU".into()
            },
            vendor: if apple { Vendor::Apple } else { Vendor::Other },
            // Metal lets the GPU use most of a Mac's memory: about three quarters of it.
            memory_mb: memory_mb * 3 / 4,
            integrated: false,
            adapter: None,
        };

        Hardware {
            cpu: Cpu {
                name: cpu,
                threads: threads(),
                memory_mb,
            },
            cards: vec![card],
        }
    }
}

fn sysctl_text(name: &str) -> Option<String> {
    let name = CString::new(name).ok()?;
    let mut size = 0_usize;

    // SAFETY: asked first for the size, then into a buffer of that size.
    unsafe {
        if libc::sysctlbyname(
            name.as_ptr(),
            std::ptr::null_mut(),
            &mut size,
            std::ptr::null_mut(),
            0,
        ) != 0
            || size == 0
        {
            return None;
        }

        let mut buffer = vec![0_u8; size];

        if libc::sysctlbyname(
            name.as_ptr(),
            buffer.as_mut_ptr().cast(),
            &mut size,
            std::ptr::null_mut(),
            0,
        ) != 0
        {
            return None;
        }

        let end = buffer
            .iter()
            .position(|byte| *byte == 0)
            .unwrap_or(buffer.len());
        let text = String::from_utf8_lossy(&buffer[..end]).trim().to_string();

        (!text.is_empty()).then_some(text)
    }
}

fn sysctl_number(name: &str) -> Option<u64> {
    let name = CString::new(name).ok()?;
    let mut value = 0_u64;
    let mut size = std::mem::size_of::<u64>();

    // SAFETY: the value is a 64-bit number, read into one.
    let read = unsafe {
        libc::sysctlbyname(
            name.as_ptr(),
            (&mut value as *mut u64).cast(),
            &mut size,
            std::ptr::null_mut(),
            0,
        )
    };

    (read == 0).then_some(value)
}
