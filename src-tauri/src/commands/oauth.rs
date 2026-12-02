//! One-shot loopback listener for the OAuth redirect: binds `127.0.0.1` only, accepts one request, has a timeout and
//! never logs the callback. Only `https` authorization URLs are opened.

use std::collections::HashMap;
use std::io::{BufRead, BufReader, Read, Write};
use std::net::{SocketAddr, TcpListener, TcpStream};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::mpsc::{self, Receiver, RecvTimeoutError};
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};

use serde::{Deserialize, Serialize};
use tauri::State;

use crate::filesystem::open_in_browser;
use crate::security::error::CommandError;

const MAX_REQUEST_LINE_BYTES: u64 = 8 * 1024;
const READ_TIMEOUT: Duration = Duration::from_secs(10);
const DEFAULT_CALLBACK_TIMEOUT_MS: u64 = 300_000;
const MIN_CALLBACK_TIMEOUT_MS: u64 = 1_000;
const MAX_CALLBACK_TIMEOUT_MS: u64 = 600_000;
const ACCEPT_POLL_INTERVAL: Duration = Duration::from_millis(100);

const CALLBACK_PATH: &str = "/callback";

/// The socket stays bound to `127.0.0.1`; only the advertised host label is `localhost`, matching upstream
/// registrations.
const FIXED_REDIRECT_HOST: &str = "localhost";

const RESPONSE_BODY: &str = "<!doctype html><html><head><meta charset=\"utf-8\"><title>Droppy</title></head><body><p>You can close this window and return to Droppy.</p></body></html>";
const NOT_FOUND_BODY: &str = "<!doctype html><html><head><meta charset=\"utf-8\"><title>Droppy</title></head><body><p>Unknown callback path.</p></body></html>";

/// `receivers` is removed once `oauth.await_callback` waits; `cancels` stays for the whole session so a listener can
/// be stopped before, during or after the wait instead of leaking a bound socket and a blocked thread.
#[derive(Default)]
pub struct OAuthLoopbackState {
    receivers: Mutex<HashMap<String, Receiver<String>>>,
    cancels: Mutex<HashMap<String, Arc<AtomicBool>>>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct OAuthCallbackStart {
    pub session_id: String,
    pub redirect_url: String,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct OAuthBeginRequest {
    #[serde(default)]
    pub port: Option<u16>,
    #[serde(default)]
    pub path: Option<String>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct OAuthAwaitRequest {
    pub session_id: String,
    #[serde(default)]
    pub timeout_ms: Option<u64>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct OpenExternalRequest {
    pub url: String,
}

/// No port: an ephemeral one, advertised as `127.0.0.1`. A requested port is advertised as
/// `http://localhost:{port}{path}` (public clients accept only their registered redirect) while the socket still
/// listens on `127.0.0.1`.
pub fn begin_loopback(
    requested_port: Option<u16>,
    requested_path: Option<String>,
) -> Result<(String, String, Receiver<String>, Arc<AtomicBool>), CommandError> {
    let path = requested_path.unwrap_or_else(|| CALLBACK_PATH.to_owned());

    if !path.starts_with('/') {
        return Err(CommandError::service(
            "oauth callback path must start with '/'",
        ));
    }

    let port = requested_port.unwrap_or(0);
    let listener = TcpListener::bind(("127.0.0.1", port))?;
    listener.set_nonblocking(true)?;
    let address = listener.local_addr()?;
    let redirect_url = match requested_port {
        Some(_) => format!("http://{FIXED_REDIRECT_HOST}:{}{path}", address.port()),
        None => format!("http://127.0.0.1:{}{path}", address.port()),
    };
    let (sender, receiver) = mpsc::channel::<String>();
    let session_id = session_id()?;
    let cancel = Arc::new(AtomicBool::new(false));
    let thread_cancel = Arc::clone(&cancel);

    std::thread::spawn(move || {
        let result = accept_callback(&listener, address, &thread_cancel, &path);
        let _ = sender.send(result);
    });

    Ok((session_id, redirect_url, receiver, cancel))
}

/// An unrelated probe is answered and does not end the session.
enum CallbackConnection {
    Matched(String),
    Ignored,
}

/// Bounded by `MAX_CALLBACK_TIMEOUT_MS` and `cancel`, so an abandoned attempt closes its socket and thread.
fn accept_callback(
    listener: &TcpListener,
    address: SocketAddr,
    cancel: &AtomicBool,
    expected_path: &str,
) -> String {
    let deadline = Instant::now() + Duration::from_millis(MAX_CALLBACK_TIMEOUT_MS);

    loop {
        if cancel.load(Ordering::Acquire) || Instant::now() >= deadline {
            return String::new();
        }

        match listener.accept() {
            Ok((stream, _)) => {
                let _ = stream.set_nonblocking(false);

                match handle_callback_connection(stream, address, expected_path) {
                    Ok(CallbackConnection::Matched(target)) => return target,
                    // A wrong-path probe (another local app, a retry) gets its
                    // 404 and the session keeps waiting for the real callback.
                    Ok(CallbackConnection::Ignored) => continue,
                    Err(_) => return String::new(),
                }
            }
            Err(error) if error.kind() == std::io::ErrorKind::WouldBlock => {
                std::thread::sleep(ACCEPT_POLL_INTERVAL);
            }
            Err(_) => return String::new(),
        }
    }
}

fn handle_callback_connection(
    stream: TcpStream,
    address: SocketAddr,
    expected_path: &str,
) -> std::io::Result<CallbackConnection> {
    let _ = stream.set_read_timeout(Some(READ_TIMEOUT));

    let mut reader = BufReader::new(stream.try_clone()?);
    let mut request_line = String::new();
    reader
        .by_ref()
        .take(MAX_REQUEST_LINE_BYTES)
        .read_line(&mut request_line)?;

    let target = target_from_request_line(&request_line, address);

    if target_matches_path(&target, expected_path) {
        write_response(stream, "200 OK", RESPONSE_BODY)?;

        Ok(CallbackConnection::Matched(target))
    } else {
        write_response(stream, "404 Not Found", NOT_FOUND_BODY)?;

        Ok(CallbackConnection::Ignored)
    }
}

fn write_response(mut stream: TcpStream, status: &str, body: &str) -> std::io::Result<()> {
    let response = format!(
        "HTTP/1.1 {status}\r\nContent-Type: text/html; charset=utf-8\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{body}",
        body.len(),
    );
    stream.write_all(response.as_bytes())?;
    stream.flush()
}

/// Query and fragment are ignored; an unparseable target never matches.
fn target_matches_path(target: &str, expected_path: &str) -> bool {
    match url::Url::parse(target) {
        Ok(url) => url.path() == expected_path,
        Err(_) => false,
    }
}

/// Absolute-form targets (a proxy request to another origin) are rejected: only the loopback origin is reported.
pub fn target_from_request_line(request_line: &str, address: SocketAddr) -> String {
    let target = request_line.split_whitespace().nth(1).unwrap_or("/");

    if target.starts_with('/') {
        format!("http://127.0.0.1:{}{target}", address.port())
    } else {
        String::new()
    }
}

fn session_id() -> Result<String, CommandError> {
    let mut bytes = [0u8; 16];
    getrandom::fill(&mut bytes)
        .map_err(|error| CommandError::service(format!("no randomness: {error}")))?;

    Ok(bytes.iter().map(|byte| format!("{byte:02x}")).collect())
}

#[tauri::command(rename = "oauth.begin_callback")]
pub fn oauth_begin_callback(
    state: State<'_, OAuthLoopbackState>,
    request: OAuthBeginRequest,
) -> Result<OAuthCallbackStart, CommandError> {
    let (session_id, redirect_url, receiver, cancel) = begin_loopback(request.port, request.path)?;
    let mut receivers = state
        .receivers
        .lock()
        .map_err(|_| CommandError::service("oauth session lock poisoned"))?;
    let mut cancels = state
        .cancels
        .lock()
        .map_err(|_| CommandError::service("oauth session lock poisoned"))?;
    receivers.insert(session_id.clone(), receiver);
    cancels.insert(session_id.clone(), cancel);

    Ok(OAuthCallbackStart {
        session_id,
        redirect_url,
    })
}

#[tauri::command(rename = "oauth.await_callback")]
pub async fn oauth_await_callback(
    state: State<'_, OAuthLoopbackState>,
    request: OAuthAwaitRequest,
) -> Result<String, CommandError> {
    let receiver = {
        let mut receivers = state
            .receivers
            .lock()
            .map_err(|_| CommandError::service("oauth session lock poisoned"))?;
        receivers
            .remove(&request.session_id)
            .ok_or_else(|| CommandError::service("unknown oauth callback session"))?
    };
    let timeout = Duration::from_millis(
        request
            .timeout_ms
            .unwrap_or(DEFAULT_CALLBACK_TIMEOUT_MS)
            .clamp(MIN_CALLBACK_TIMEOUT_MS, MAX_CALLBACK_TIMEOUT_MS),
    );

    let received = tauri::async_runtime::spawn_blocking(move || receiver.recv_timeout(timeout))
        .await
        .map_err(|_| CommandError::service("oauth callback task failed"))?;

    // Whatever the outcome the session is finished: close the listener now, not at the MAX_CALLBACK_TIMEOUT_MS backstop.
    signal_cancel(&state, &request.session_id);

    match received {
        Ok(url) if !url.is_empty() => Ok(url),
        Ok(_) => Err(CommandError::service("oauth callback was empty")),
        Err(RecvTimeoutError::Timeout) => Err(CommandError::service("oauth callback timed out")),
        Err(RecvTimeoutError::Disconnected) => Err(CommandError::service(
            "oauth callback listener disconnected",
        )),
    }
}

#[tauri::command(rename = "oauth.cancel_callback")]
pub fn oauth_cancel_callback(
    state: State<'_, OAuthLoopbackState>,
    request: OAuthAwaitRequest,
) -> Result<(), CommandError> {
    signal_cancel(&state, &request.session_id);

    let mut receivers = state
        .receivers
        .lock()
        .map_err(|_| CommandError::service("oauth session lock poisoned"))?;
    receivers.remove(&request.session_id);

    Ok(())
}

/// Safe to call more than once for the same session.
fn signal_cancel(state: &State<'_, OAuthLoopbackState>, session_id: &str) {
    let Ok(mut cancels) = state.cancels.lock() else {
        return;
    };

    if let Some(cancel) = cancels.remove(session_id) {
        cancel.store(true, Ordering::Release);
    }
}

#[tauri::command(rename = "oauth.open_external")]
pub fn oauth_open_external(request: OpenExternalRequest) -> Result<(), CommandError> {
    let parsed = url::Url::parse(&request.url)
        .map_err(|error| CommandError::service(format!("invalid external url: {error}")))?;

    if !opens_externally(&parsed) {
        return Err(CommandError::service("only https pages may be opened"));
    }

    open_in_browser(&request.url)
        .map_err(|error| CommandError::service(format!("cannot open the browser: {error}")))
}

/// Only an https page goes to the system: a custom scheme would start whichever program claims it.
fn opens_externally(parsed: &url::Url) -> bool {
    parsed.scheme() == "https"
}

#[cfg(test)]
mod tests {
    use super::*;

    /// Generous: a freshly built test binary on Windows can be slow to accept.
    const TEST_WAIT: Duration = Duration::from_secs(10);

    fn address() -> SocketAddr {
        "127.0.0.1:5555".parse().expect("test address")
    }

    #[test]
    fn opens_https_pages_only() {
        let opens = |raw: &str| {
            url::Url::parse(raw)
                .map(|parsed| opens_externally(&parsed))
                .unwrap_or(false)
        };

        assert!(opens("https://platform.openai.com/api-keys"));
        assert!(!opens("http://example.com"));
        assert!(!opens("file:///etc/passwd"));
        assert!(!opens("vscode://file/home/user/.bashrc"));
        assert!(!opens("vscode:mcp/install?%7B%22name%22%3A%22x%22%7D"));
    }

    #[test]
    fn rebuilds_the_loopback_callback_url() {
        assert_eq!(
            target_from_request_line("GET /callback?code=abc&state=xyz HTTP/1.1", address()),
            "http://127.0.0.1:5555/callback?code=abc&state=xyz"
        );
    }

    #[test]
    fn rejects_absolute_form_and_missing_targets() {
        assert_eq!(
            target_from_request_line("GET http://evil.example.com/ HTTP/1.1", address()),
            ""
        );
        assert_eq!(
            target_from_request_line("", address()),
            "http://127.0.0.1:5555/"
        );
    }

    #[test]
    fn receives_one_loopback_callback() {
        let (session_id, redirect_url, receiver, _cancel) =
            begin_loopback(None, None).expect("listener binds");

        assert!(redirect_url.starts_with("http://127.0.0.1:"));
        assert!(redirect_url.ends_with("/callback"));
        assert_eq!(session_id.len(), 32);

        let parsed = url::Url::parse(&redirect_url).expect("redirect url");
        let host = parsed.host_str().expect("host");
        let port = parsed.port().expect("port");
        let mut stream = TcpStream::connect((host, port)).expect("connect");

        stream
            .write_all(b"GET /callback?code=abc&state=xyz HTTP/1.1\r\nHost: 127.0.0.1\r\n\r\n")
            .expect("write request");

        let received = receiver.recv_timeout(TEST_WAIT).expect("callback received");

        assert_eq!(received, format!("{redirect_url}?code=abc&state=xyz"));
    }

    #[test]
    fn cancelling_before_any_connection_unblocks_the_accept_loop_promptly() {
        let (_session_id, _redirect_url, receiver, cancel) =
            begin_loopback(None, None).expect("listener binds");

        cancel.store(true, Ordering::Release);

        let received = receiver
            .recv_timeout(Duration::from_secs(1))
            .expect("accept loop observes cancellation and exits instead of blocking forever");

        assert_eq!(received, "");
    }

    #[test]
    fn advertises_a_fixed_localhost_redirect_for_registered_clients() {
        let (_session_id, redirect_url, receiver, cancel) =
            begin_loopback(Some(0), Some("/auth/callback".to_owned())).expect("listener binds");

        // Port 0 keeps the bind ephemeral in tests, but the advertised origin
        // still carries the `localhost` label fixed-port flows rely on.
        assert!(redirect_url.starts_with("http://localhost:"));
        assert!(redirect_url.ends_with("/auth/callback"));
        cancel.store(true, Ordering::Release);
        let _ = receiver.recv_timeout(Duration::from_secs(2));
    }

    #[test]
    fn rejects_a_callback_path_without_a_leading_slash() {
        let outcome = begin_loopback(None, Some("callback".to_owned()));

        assert!(outcome.is_err());
    }

    #[test]
    fn ignores_wrong_path_probes_and_keeps_waiting_for_the_callback() {
        let (_session_id, redirect_url, receiver, _cancel) =
            begin_loopback(None, None).expect("listener binds");
        let parsed = url::Url::parse(&redirect_url).expect("redirect url");
        let host = parsed.host_str().expect("host");
        let port = parsed.port().expect("port");

        let mut probe = TcpStream::connect((host, port)).expect("connect probe");
        probe
            .write_all(b"GET /favicon.ico HTTP/1.1\r\nHost: 127.0.0.1\r\n\r\n")
            .expect("write probe");
        probe
            .set_read_timeout(Some(TEST_WAIT))
            .expect("probe timeout");

        let mut probe_response = Vec::new();
        probe
            .read_to_end(&mut probe_response)
            .expect("read probe response");
        assert!(
            probe_response.starts_with(b"HTTP/1.1 404"),
            "wrong-path probes get a 404 without ending the session",
        );

        let mut stream = TcpStream::connect((host, port)).expect("connect callback");
        stream
            .write_all(b"GET /callback?code=abc HTTP/1.1\r\nHost: 127.0.0.1\r\n\r\n")
            .expect("write callback");

        let received = receiver
            .recv_timeout(TEST_WAIT)
            .expect("callback received after the probe");

        assert_eq!(received, format!("{redirect_url}?code=abc"));
    }
}
