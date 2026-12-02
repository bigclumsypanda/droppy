//! One JSON-RPC message per line over stdin/stdout. The webview runs the protocol; this starts the program, passes
//! lines and ends it (with its whole process tree) when asked or when the app closes.

use std::collections::HashMap;
use std::path::Path;
use std::process::Stdio;
use std::sync::Mutex;

use serde::Serialize;
use tauri::ipc::Channel;
use tokio::io::{AsyncBufReadExt, AsyncWriteExt, BufReader};
use tokio::process::{ChildStdin, Command};
use tokio::sync::Mutex as AsyncMutex;

use super::run::{hide_console, kill_tree};

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase", tag = "kind")]
pub enum ServerEvent {
    /// A JSON-RPC message from stdout.
    Message { line: String },
    /// A stderr line, for the log.
    Log { line: String },
    /// It ended.
    Exit { code: Option<i32> },
}

struct Server {
    stdin: std::sync::Arc<AsyncMutex<ChildStdin>>,
    pid: Option<u32>,
}

/// By the id the webview gave them.
#[derive(Default)]
pub struct Servers(Mutex<HashMap<String, Server>>);

impl Servers {
    pub fn stop(&self, id: &str) {
        let server = self
            .0
            .lock()
            .ok()
            .and_then(|mut servers| servers.remove(id));

        if let Some(Server { pid: Some(pid), .. }) = server {
            kill_tree(pid);
        }
    }

    pub fn stop_all(&self) {
        let ids: Vec<String> = self
            .0
            .lock()
            .map(|servers| servers.keys().cloned().collect())
            .unwrap_or_default();

        for id in ids {
            self.stop(&id);
        }
    }

    pub async fn send(&self, id: &str, line: &str) -> Result<(), String> {
        let stdin = self
            .0
            .lock()
            .map_err(|_| "the server list is poisoned".to_string())?
            .get(id)
            .map(|server| server.stdin.clone())
            .ok_or_else(|| format!("MCP server '{id}' is not running"))?;
        let mut stdin = stdin.lock().await;
        let mut message = line.replace(['\r', '\n'], " ");
        message.push('\n');
        stdin
            .write_all(message.as_bytes())
            .await
            .map_err(|error| format!("cannot write to MCP server '{id}': {error}"))?;
        stdin
            .flush()
            .await
            .map_err(|error| format!("cannot write to MCP server '{id}': {error}"))
    }

    /// A program found on PATH may be a `.cmd` (npx, uvx) on Windows.
    pub fn start(
        &self,
        id: &str,
        spawn: Spawn<'_>,
        events: Channel<ServerEvent>,
    ) -> Result<(), String> {
        self.stop(id);

        let name = expand(spawn.program);
        let program = which::which(&name).map_err(|_| format!("'{name}' was not found on PATH"))?;
        let mut command = Command::new(program);
        command
            .args(spawn.args.iter().map(|arg| expand(arg)))
            .envs(
                spawn
                    .env
                    .iter()
                    .map(|(key, value)| (key.as_str(), expand(value))),
            )
            .stdin(Stdio::piped())
            .stdout(Stdio::piped())
            .stderr(Stdio::piped())
            .kill_on_drop(true);

        if let Some(cwd) = spawn.cwd.filter(|cwd| cwd.is_dir()) {
            command.current_dir(cwd);
        }

        hide_console(&mut command);

        let mut child = command
            .spawn()
            .map_err(|error| format!("cannot start '{name}': {error}"))?;
        let stdin = child.stdin.take().ok_or("no stdin")?;
        let stdout = child.stdout.take().ok_or("no stdout")?;
        let stderr = child.stderr.take().ok_or("no stderr")?;
        let pid = child.id();

        self.0
            .lock()
            .map_err(|_| "the server list is poisoned".to_string())?
            .insert(
                id.to_string(),
                Server {
                    stdin: std::sync::Arc::new(AsyncMutex::new(stdin)),
                    pid,
                },
            );

        let logs = events.clone();
        tokio::spawn(async move {
            let mut lines = BufReader::new(stderr).lines();

            while let Ok(Some(line)) = lines.next_line().await {
                let _ = logs.send(ServerEvent::Log { line });
            }
        });

        tokio::spawn(async move {
            let mut lines = BufReader::new(stdout).lines();

            while let Ok(Some(line)) = lines.next_line().await {
                if !line.trim().is_empty() && events.send(ServerEvent::Message { line }).is_err() {
                    break;
                }
            }

            let code = child.wait().await.ok().and_then(|status| status.code());
            let _ = events.send(ServerEvent::Exit { code });
        });

        Ok(())
    }
}

/// Filled from the app's environment (what a `.mcp.json` entry leaves for the machine, such as an API key);
/// `${DROPPY_DIR}` is the folder of Droppy's program, where an installer lays the programs it ships.
pub fn expand(value: &str) -> String {
    let mut out = String::with_capacity(value.len());
    let mut rest = value;

    while let Some(start) = rest.find("${") {
        out.push_str(&rest[..start]);
        let after = &rest[start + 2..];

        let Some(end) = after.find('}') else {
            out.push_str(&rest[start..]);
            return out;
        };

        let inner = &after[..end];
        let (name, fallback) = match inner.split_once(":-") {
            Some((name, fallback)) => (name, Some(fallback)),
            None => (inner, None),
        };
        let known = if name == "DROPPY_DIR" {
            droppy_dir()
        } else {
            std::env::var(name).ok().filter(|found| !found.is_empty())
        };
        out.push_str(&known.or(fallback.map(str::to_string)).unwrap_or_default());
        rest = &after[end + 1..];
    }

    out.push_str(rest);
    out
}

fn droppy_dir() -> Option<String> {
    std::env::current_exe()
        .ok()?
        .parent()
        .map(|dir| dir.to_string_lossy().into_owned())
}

pub struct Spawn<'a> {
    pub program: &'a str,
    pub args: &'a [String],
    pub env: &'a HashMap<String, String>,
    pub cwd: Option<&'a Path>,
}

#[cfg(test)]
mod tests {
    use super::expand;

    #[test]
    fn fills_variables_from_the_environment_or_their_default() {
        std::env::set_var("DROPPY_TEST_TOKEN", "abc");
        assert_eq!(expand("key=${DROPPY_TEST_TOKEN}"), "key=abc");
        assert_eq!(expand("${DROPPY_TEST_MISSING:-none}/x"), "none/x");
        assert_eq!(expand("${DROPPY_TEST_MISSING}"), "");
        assert_eq!(expand("plain ${unclosed"), "plain ${unclosed");
        assert!(!expand("${DROPPY_DIR}").is_empty());
    }
}
