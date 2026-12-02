use serde::Serialize;

use crate::security::error::CommandError;
use crate::security::path_guard::PathGuard;

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PickedPath {
    pub path: String,
}

pub(crate) fn lock_error(
    _: std::sync::PoisonError<std::sync::MutexGuard<'_, PathGuard>>,
) -> CommandError {
    CommandError::service("path guard lock is poisoned")
}
