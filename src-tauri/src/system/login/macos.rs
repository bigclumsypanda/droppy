//! macOS starts the launch agents in the user's `~/Library/LaunchAgents` when they sign in.

use std::path::PathBuf;

use super::LoginItem;

/// Also its file's name; a development build apart.
fn label() -> &'static str {
    if cfg!(debug_assertions) {
        "app.droppy.desktop.development"
    } else {
        "app.droppy.desktop"
    }
}

pub struct LaunchAgent;

impl LaunchAgent {
    fn path() -> Result<PathBuf, String> {
        let home = std::env::var_os("HOME").ok_or("the home folder is not known")?;

        Ok(PathBuf::from(home)
            .join("Library/LaunchAgents")
            .join(format!("{}.plist", label())))
    }
}

impl LoginItem for LaunchAgent {
    fn read(&self) -> Result<Option<Vec<String>>, String> {
        let Ok(text) = std::fs::read_to_string(Self::path()?) else {
            return Ok(None);
        };

        // The program and its arguments are the strings of ProgramArguments' array; the program comes first.
        let array = text
            .split_once("<array>")
            .and_then(|(_, rest)| rest.split_once("</array>"))
            .map_or("", |(array, _)| array);
        let args = array
            .split("<string>")
            .skip(2)
            .filter_map(|part| {
                part.split_once("</string>")
                    .map(|(value, _)| unescape(value))
            })
            .collect();

        Ok(Some(args))
    }

    fn write(&self, args: Option<&[String]>) -> Result<(), String> {
        let path = Self::path()?;

        let Some(args) = args else {
            return match std::fs::remove_file(&path) {
                Err(error) if error.kind() != std::io::ErrorKind::NotFound => {
                    Err(error.to_string())
                }
                _ => Ok(()),
            };
        };

        let program = std::env::current_exe().map_err(|error| error.to_string())?;
        let strings = std::iter::once(program.to_string_lossy().into_owned())
            .chain(args.iter().cloned())
            .map(|value| format!("    <string>{}</string>", escape(&value)))
            .collect::<Vec<_>>()
            .join("\n");
        let plist = format!(
            "<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n<!DOCTYPE plist PUBLIC \"-//Apple//DTD PLIST 1.0//EN\" \"http://www.apple.com/DTDs/PropertyList-1.0.dtd\">\n<plist version=\"1.0\">\n<dict>\n  <key>Label</key>\n  <string>{}</string>\n  <key>ProgramArguments</key>\n  <array>\n{strings}\n  </array>\n  <key>RunAtLoad</key>\n  <true/>\n</dict>\n</plist>\n",
            label()
        );

        if let Some(folder) = path.parent() {
            std::fs::create_dir_all(folder).map_err(|error| error.to_string())?;
        }

        std::fs::write(&path, plist).map_err(|error| error.to_string())
    }
}

fn escape(value: &str) -> String {
    value
        .replace('&', "&amp;")
        .replace('<', "&lt;")
        .replace('>', "&gt;")
}

fn unescape(value: &str) -> String {
    value
        .replace("&lt;", "<")
        .replace("&gt;", ">")
        .replace("&amp;", "&")
}
