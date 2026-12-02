//! The system's list of programs started at sign-in is the truth (the user may switch Droppy off there): Droppy is in
//! it with `--autostart`, plus `--background` to start in the tray.

use std::sync::atomic::{AtomicBool, Ordering};

use serde::{Deserialize, Serialize};

use crate::system::login;

const AUTOSTART: &str = "--autostart";
const BACKGROUND: &str = "--background";

pub struct Launch {
    hidden: AtomicBool,
}

impl Launch {
    pub fn from_args() -> Self {
        Self {
            hidden: AtomicBool::new(std::env::args().any(|arg| arg == BACKGROUND)),
        }
    }

    /// And the window has not been opened since.
    pub fn hidden(&self) -> bool {
        self.hidden.load(Ordering::Relaxed)
    }

    pub fn reveal(&self) {
        self.hidden.store(false, Ordering::Relaxed);
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct Startup {
    pub with_system: bool,
    /// …and then in the tray, its window hidden.
    pub in_background: bool,
}

pub fn read() -> Result<Startup, String> {
    let args = login::current().read()?;

    Ok(Startup {
        with_system: args.is_some(),
        in_background: args.is_some_and(|args| args.iter().any(|arg| arg == BACKGROUND)),
    })
}

/// Reads back how the system now has it.
pub fn write(startup: &Startup) -> Result<Startup, String> {
    let args = startup.with_system.then(|| {
        let mut args = vec![AUTOSTART.to_string()];

        if startup.in_background {
            args.push(BACKGROUND.to_string());
        }

        args
    });

    login::current().write(args.as_deref())?;

    read()
}
