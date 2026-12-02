use super::{Access, AccessState, Permissions};

/// The system lets a program use the microphone, the screen and the input without asking the user first.
pub struct NothingAsked;

impl Permissions for NothingAsked {
    fn list(&self) -> Vec<AccessState> {
        Vec::new()
    }

    fn ask(&self, _access: Access) -> Result<(), String> {
        Ok(())
    }
}
