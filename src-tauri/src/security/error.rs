//! `CommandError` serializes, so Tauri rejects the frontend promise with the object, which
//! `src/Application/Errors/NativeErrorMapper.ts` maps to a typed `SecurityError`. The dotted codes are mirrored by the
//! frontend's `SecurityErrorCode` union.

use serde::Serialize;

/// The frontend's set adds its own.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
pub enum SecurityErrorCode {
    #[serde(rename = "path.outside_scope")]
    PathOutsideScope,
    /// Missing or unusable OS keychain/keyring, unsupported platform.
    #[serde(rename = "secure.store_unavailable")]
    SecureStoreUnavailable,
    /// Corrupt snapshot, wrong key, truncated file.
    #[serde(rename = "secure.store_corrupt")]
    SecureStoreCorrupt,
}

impl std::fmt::Display for SecurityErrorCode {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        f.write_str(match self {
            SecurityErrorCode::PathOutsideScope => "path.outside_scope",
            SecurityErrorCode::SecureStoreUnavailable => "secure.store_unavailable",
            SecurityErrorCode::SecureStoreCorrupt => "secure.store_corrupt",
        })
    }
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SecurityError {
    pub code: SecurityErrorCode,
    pub message: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub operation: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub detail: Option<String>,
}

impl SecurityError {
    pub fn path_outside_scope(operation: &str, candidate: &str, reason: &str) -> Self {
        Self {
            code: SecurityErrorCode::PathOutsideScope,
            message: format!("{reason} for '{operation}'"),
            operation: Some(operation.to_string()),
            detail: Some(candidate.to_string()),
        }
    }

    /// `operation` names the failing secure command (e.g. `secure.get_provider_credential`).
    pub fn secure_store_unavailable(operation: &str, reason: &str) -> Self {
        Self {
            code: SecurityErrorCode::SecureStoreUnavailable,
            message: format!("{reason} for '{operation}'"),
            operation: Some(operation.to_string()),
            detail: None,
        }
    }

    pub fn secure_store_corrupt(operation: &str, reason: &str) -> Self {
        Self {
            code: SecurityErrorCode::SecureStoreCorrupt,
            message: format!("{reason} for '{operation}'"),
            operation: Some(operation.to_string()),
            detail: None,
        }
    }
}

/// I/O, size limits, uninitialized service.
#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ServiceError {
    pub message: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub operation: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub detail: Option<String>,
}

/// The `kind` tag tells security denials from ordinary service failures.
#[derive(Debug, Clone, Serialize)]
#[serde(tag = "kind", rename_all = "snake_case")]
pub enum CommandError {
    Security(SecurityError),
    Service(ServiceError),
    Render(crate::render::RenderError),
}

impl CommandError {
    pub fn service(message: impl Into<String>) -> Self {
        CommandError::Service(ServiceError {
            message: message.into(),
            operation: None,
            detail: None,
        })
    }
}

impl From<SecurityError> for CommandError {
    fn from(value: SecurityError) -> Self {
        CommandError::Security(value)
    }
}

impl From<crate::render::RenderError> for CommandError {
    fn from(value: crate::render::RenderError) -> Self {
        CommandError::Render(value)
    }
}

impl From<std::io::Error> for CommandError {
    fn from(value: std::io::Error) -> Self {
        CommandError::service(format!("io error: {value}"))
    }
}

impl std::fmt::Display for CommandError {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        match self {
            CommandError::Security(security) => {
                write!(f, "[{}] {}", security.code, security.message)
            }
            CommandError::Service(service) => f.write_str(&service.message),
            CommandError::Render(render) => f.write_str(&render.message),
        }
    }
}

impl std::error::Error for CommandError {}

#[cfg(test)]
mod tests {
    use super::*;

    fn serialize(error: CommandError) -> serde_json::Value {
        serde_json::to_value(error).expect("CommandError must serialize")
    }

    #[test]
    fn security_errors_serialize_with_kind_tag_and_dotted_code() {
        let value = serialize(CommandError::from(SecurityError::path_outside_scope(
            "document.open",
            "/etc/passwd",
            "path resolved outside every allowed scope",
        )));

        assert_eq!(value["kind"], "security");
        assert_eq!(value["code"], "path.outside_scope");
        assert_eq!(value["operation"], "document.open");
        assert_eq!(value["detail"], "/etc/passwd");
        assert!(value["message"].as_str().unwrap().contains("document.open"));
    }

    #[test]
    fn service_errors_serialize_with_kind_tag() {
        let value = serialize(CommandError::service("disk is full"));

        assert_eq!(value["kind"], "service");
        assert_eq!(value["message"], "disk is full");
        assert!(value.get("code").is_none());
    }

    #[test]
    fn secure_store_errors_serialize_with_dotted_codes() {
        let unavailable = serialize(CommandError::from(SecurityError::secure_store_unavailable(
            "secure.get_provider_credential",
            "OS keyring is unavailable",
        )));
        assert_eq!(unavailable["kind"], "security");
        assert_eq!(unavailable["code"], "secure.store_unavailable");
        assert_eq!(unavailable["operation"], "secure.get_provider_credential");

        let corrupt = serialize(CommandError::from(SecurityError::secure_store_corrupt(
            "secure.get_provider_credential",
            "vault snapshot cannot be unlocked",
        )));
        assert_eq!(corrupt["code"], "secure.store_corrupt");
    }
}
