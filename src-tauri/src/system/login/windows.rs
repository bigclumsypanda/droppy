//! Windows starts the programs named under the user's `Run` key when they sign in.

use windows_registry::CURRENT_USER;

use super::LoginItem;

const RUN: &str = r"Software\Microsoft\Windows\CurrentVersion\Run";

pub struct RunKey;

impl LoginItem for RunKey {
    fn read(&self) -> Result<Option<Vec<String>>, String> {
        let Ok(key) = CURRENT_USER.open(RUN) else {
            return Ok(None);
        };

        Ok(key
            .get_string(super::entry_name())
            .ok()
            .map(|command| super::command_args(&command)))
    }

    fn write(&self, args: Option<&[String]>) -> Result<(), String> {
        let key = CURRENT_USER
            .create(RUN)
            .map_err(|error| error.to_string())?;

        let Some(args) = args else {
            // Not there is what was asked for: a missing entry is no failure.
            if key.get_string(super::entry_name()).is_err() {
                return Ok(());
            }

            return key
                .remove_value(super::entry_name())
                .map_err(|error| error.to_string());
        };

        let program = std::env::current_exe().map_err(|error| error.to_string())?;

        key.set_string(
            super::entry_name(),
            super::join_command(&program.to_string_lossy(), args),
        )
        .map_err(|error| error.to_string())
    }
}
