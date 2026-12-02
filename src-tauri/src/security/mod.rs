//! Provider destination validation lives in the application layer
//! (`src/Application/Security/Paths/ProviderDestinationValidator.ts`); the native HTTP transport must re-validate
//! destinations before issuing requests.

pub mod error;
pub mod path_guard;
pub mod vault;
