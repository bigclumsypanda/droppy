//! A system Droppy cannot be started with yet (Linux until it gets its XDG autostart entry).

use super::LoginItem;

pub struct Unsupported;

impl LoginItem for Unsupported {
    fn read(&self) -> Result<Option<Vec<String>>, String> {
        Ok(None)
    }

    fn write(&self, _args: Option<&[String]>) -> Result<(), String> {
        Err("starting with the system is not supported here yet".into())
    }
}
