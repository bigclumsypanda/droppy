//! A plugin pool may run each `execute` on another connection, so atomic batches (migrations, chat-event commits)
//! go through `db.transaction`: one connection, one transaction. Its key is derived from `app_data_dir`, never taken
//! from the caller, so only the app's own database is reachable.

use serde::Deserialize;
use sqlx::Acquire;
use tauri::{AppHandle, Manager, Runtime};
use tauri_plugin_sql::DbInstances;

use crate::security::error::CommandError;

pub const APP_DATABASE_FILE_NAME: &str = "droppy.db";

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DbStep {
    pub sql: String,
    #[serde(default)]
    pub params: Vec<serde_json::Value>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DbTransactionRequest {
    pub steps: Vec<DbStep>,
    /// Deleted something big: once committed, `VACUUM` gives the room back in the background.
    #[serde(default)]
    pub compact: bool,
}

/// The webview loads this exact key through `Database.load`, so a lookup by it finds the plugin's pool.
pub(crate) fn app_database_key<R: Runtime>(app: &AppHandle<R>) -> Result<String, CommandError> {
    let dir = app
        .path()
        .app_data_dir()
        .map_err(|error| CommandError::service(format!("cannot resolve app data dir: {error}")))?;
    Ok(app_database_key_from_dir(&dir))
}

fn app_database_key_from_dir(dir: &std::path::Path) -> String {
    format!(
        "sqlite:{}",
        dir.join(APP_DATABASE_FILE_NAME).to_string_lossy()
    )
}

pub(crate) fn app_database_path<R: Runtime>(app: &AppHandle<R>) -> Result<String, CommandError> {
    let dir = app
        .path()
        .app_data_dir()
        .map_err(|error| CommandError::service(format!("cannot resolve app data dir: {error}")))?;
    Ok(dir
        .join(APP_DATABASE_FILE_NAME)
        .to_string_lossy()
        .into_owned())
}

fn sql_error(operation: &str, error: sqlx::Error) -> CommandError {
    CommandError::service(format!("db.transaction {operation} failed: {error}"))
}

/// Numbers are bound with integer affinity (i64/u64 when they fit, else f64): the plugin binds every JSON number as
/// f64, which would store flag/counter columns as REAL.
#[tauri::command(rename = "db.transaction")]
pub async fn db_transaction<R: Runtime>(
    app: AppHandle<R>,
    request: DbTransactionRequest,
) -> Result<(), CommandError> {
    let db_key = app_database_key(&app)?;

    let instances = app.state::<DbInstances>();
    let pools = instances.0.read().await;
    let pool = match pools.get(&db_key) {
        Some(tauri_plugin_sql::DbPool::Sqlite(pool)) => pool.clone(),
        None => {
            return Err(CommandError::service(
                "application database is not loaded; run app.database_info + plugin load first",
            ))
        }
    };
    drop(pools);

    let mut connection = pool
        .acquire()
        .await
        .map_err(|error| sql_error("acquire", error))?;

    // Defense in depth: the pooled connection used for this batch enforces
    // foreign keys even though the plugin pool does not enable the pragma by
    // default. Repository code additionally enforces references explicitly
    // (explicit child deletes, existence checks), so production behavior never
    // depends on this pragma alone.
    sqlx::query("PRAGMA foreign_keys = ON")
        .execute(&mut *connection)
        .await
        .map_err(|error| sql_error("pragma foreign_keys", error))?;

    // Deleted rows (messages, pictures) are overwritten where they lay, not only unlinked.
    sqlx::query("PRAGMA secure_delete = ON")
        .execute(&mut *connection)
        .await
        .map_err(|error| sql_error("pragma secure_delete", error))?;

    let mut transaction = connection
        .begin()
        .await
        .map_err(|error| sql_error("begin", error))?;

    for step in &request.steps {
        bind_json_params(sqlx::query(&step.sql), &step.params)
            .execute(&mut *transaction)
            .await
            .map_err(|error| sql_error("execute", error))?;
    }

    transaction
        .commit()
        .await
        .map_err(|error| sql_error("commit", error))?;
    drop(connection);

    // Not waited for (slow on a big database); a reader holding the database makes it fail, and the room comes back
    // with the next deletion.
    if request.compact {
        tauri::async_runtime::spawn(async move {
            if let Ok(mut connection) = pool.acquire().await {
                if let Err(error) = sqlx::query("VACUUM").execute(&mut *connection).await {
                    eprintln!("[droppy] the database could not be compacted: {error}");
                }
            }
        });
    }

    Ok(())
}

/// Numbers keep integer affinity (i64 when it fits, else f64); the SQL plugin would store them as REAL.
pub(crate) fn bind_json_params<'q>(
    mut query: sqlx::query::Query<'q, sqlx::Sqlite, sqlx::sqlite::SqliteArguments<'q>>,
    params: &'q [serde_json::Value],
) -> sqlx::query::Query<'q, sqlx::Sqlite, sqlx::sqlite::SqliteArguments<'q>> {
    for value in params {
        if value.is_null() {
            query = query.bind(None::<serde_json::Value>);
        } else if let Some(text) = value.as_str() {
            query = query.bind(text);
        } else if let Some(number) = value.as_number() {
            if let Some(int) = number.as_i64() {
                query = query.bind(int);
            } else if let Some(uint) = number.as_u64() {
                // sqlx sqlite binds i64; values beyond i64::MAX fall back to
                // f64 rather than failing the batch.
                match i64::try_from(uint) {
                    Ok(int) => query = query.bind(int),
                    Err(_) => query = query.bind(uint as f64),
                }
            } else {
                query = query.bind(number.as_f64().unwrap_or_default());
            }
        } else {
            query = query.bind(value);
        }
    }

    query
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn database_key_uses_app_data_dir_and_fixed_file_name() {
        let key = app_database_key_from_dir(std::path::Path::new("/app/data"));
        let (scheme, path) = key.split_once(':').expect("key must be a sqlite: URL");
        assert_eq!(scheme, "sqlite");
        // `join` uses the platform separator, so the expected path is built the
        // same way instead of hardcoding '/'.
        assert_eq!(
            std::path::Path::new(path),
            std::path::Path::new("/app/data").join(APP_DATABASE_FILE_NAME)
        );
    }
}
