//! Frames are served from `droppyframe` with a CSP of their own (scripts, styles, web libraries), inside an iframe
//! sandboxed with `allow-scripts` only (an opaque origin), so they cannot reach the app's storage, cookies or IPC.
//! The app's own CSP never loosens.

use std::collections::{HashMap, VecDeque};
use std::sync::Mutex;

use serde::Deserialize;
use tauri::http::{Request, Response, StatusCode};
use tauri::State;

use crate::security::error::CommandError;

pub const FRAME_SCHEME: &str = "droppyframe";

/// The oldest goes first (a reopened chat stages its frames again).
const KEPT_FRAMES: usize = 96;

/// Bytes.
const MAX_FRAME_BYTES: usize = 512 * 1024;

/// Everything a web page may, inside its sandbox.
const FRAME_CSP: &str =
    "default-src * data: blob: 'unsafe-inline' 'unsafe-eval'; frame-ancestors *";

#[derive(Debug, Default)]
pub struct WhiteboardFrames {
    frames: Mutex<(HashMap<String, String>, VecDeque<String>)>,
}

impl WhiteboardFrames {
    fn put(&self, html: String) -> Result<String, String> {
        if html.len() > MAX_FRAME_BYTES {
            return Err(format!(
                "the frame is larger than {} KB",
                MAX_FRAME_BYTES / 1024
            ));
        }

        let mut bytes = [0_u8; 12];
        getrandom::fill(&mut bytes).map_err(|error| format!("cannot name the frame: {error}"))?;
        let id: String = bytes.iter().map(|byte| format!("{byte:02x}")).collect();
        let mut guard = self
            .frames
            .lock()
            .map_err(|_| "the whiteboard failed".to_string())?;
        let (frames, order) = &mut *guard;

        frames.insert(id.clone(), html);
        order.push_back(id.clone());

        while order.len() > KEPT_FRAMES {
            if let Some(oldest) = order.pop_front() {
                frames.remove(&oldest);
            }
        }

        Ok(id)
    }

    fn get(&self, id: &str) -> Option<String> {
        self.frames.lock().ok()?.0.get(id).cloned()
    }
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct PutFrameRequest {
    html: String,
}

/// Answers the id its URL ends with.
#[tauri::command(rename = "whiteboard.put_frame")]
pub fn whiteboard_put_frame(
    frames: State<'_, WhiteboardFrames>,
    request: PutFrameRequest,
) -> Result<String, CommandError> {
    frames.put(request.html).map_err(CommandError::service)
}

/// On Windows `http://droppyframe.localhost/<id>`.
pub fn serve(frames: &WhiteboardFrames, request: &Request<Vec<u8>>) -> Response<Vec<u8>> {
    let id = request.uri().path().trim_start_matches('/');

    match frames.get(id) {
        Some(html) => Response::builder()
            .status(StatusCode::OK)
            .header("Content-Type", "text/html; charset=utf-8")
            .header("Content-Security-Policy", FRAME_CSP)
            .header("Cache-Control", "no-store")
            .body(html.into_bytes())
            .unwrap_or_else(|_| Response::new(Vec::new())),
        None => Response::builder()
            .status(StatusCode::NOT_FOUND)
            .body(Vec::new())
            .unwrap_or_else(|_| Response::new(Vec::new())),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn serves_a_staged_frame_with_its_own_policy_and_forgets_old_ones() {
        let frames = WhiteboardFrames::default();
        let id = frames.put("<p>hi</p>".into()).unwrap();
        let request = Request::builder()
            .uri(format!("droppyframe://localhost/{id}"))
            .body(Vec::new())
            .unwrap();
        let response = serve(&frames, &request);

        assert_eq!(response.status(), StatusCode::OK);
        assert_eq!(response.headers()["Content-Security-Policy"], FRAME_CSP);
        assert_eq!(response.body(), b"<p>hi</p>");

        for _ in 0..KEPT_FRAMES {
            frames.put("x".into()).unwrap();
        }

        assert_eq!(serve(&frames, &request).status(), StatusCode::NOT_FOUND);
        assert!(frames.put("x".repeat(MAX_FRAME_BYTES + 1)).is_err());
    }
}
