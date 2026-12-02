//! Systems whose programs inherit the user's own search path however they are
//! started (Windows reads it from the user's settings for every process): nothing to fill in.

use super::SearchPath;

pub struct Inherited;

impl SearchPath for Inherited {
    fn user_path(&self) -> Option<String> {
        None
    }
}
