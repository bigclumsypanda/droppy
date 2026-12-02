#[cfg(target_os = "macos")]
mod macos;
#[cfg(not(any(windows, target_os = "macos")))]
mod unsupported;
#[cfg(windows)]
mod windows;

pub trait LoginItem: Send + Sync {
    /// `None` when it is not started then.
    fn read(&self) -> Result<Option<Vec<String>>, String>;

    /// `None`: no longer.
    fn write(&self, args: Option<&[String]>) -> Result<(), String>;
}

pub fn current() -> Box<dyn LoginItem> {
    #[cfg(windows)]
    return Box::new(windows::RunKey);

    #[cfg(target_os = "macos")]
    return Box::new(macos::LaunchAgent);

    #[cfg(not(any(windows, target_os = "macos")))]
    return Box::new(unsupported::Unsupported);
}

/// A development build has its own, so it never replaces the installed app's entry.
#[cfg_attr(not(windows), allow(dead_code))]
pub fn entry_name() -> &'static str {
    if cfg!(debug_assertions) {
        "Droppy (development)"
    } else {
        crate::identity::APP_NAME
    }
}

/// The program quoted (its path may hold spaces), then plain-flag arguments.
#[cfg_attr(not(windows), allow(dead_code))]
pub fn join_command(program: &str, args: &[String]) -> String {
    std::iter::once(format!("\"{program}\""))
        .chain(args.iter().cloned())
        .collect::<Vec<_>>()
        .join(" ")
}

/// Also by hand: the program unquoted, without spaces.
#[cfg_attr(not(windows), allow(dead_code))]
pub fn command_args(command: &str) -> Vec<String> {
    let command = command.trim();
    let rest = match command.strip_prefix('"') {
        Some(quoted) => quoted.split_once('"').map_or("", |(_, rest)| rest),
        None => command.split_once(' ').map_or("", |(_, rest)| rest),
    };

    rest.split_whitespace().map(str::to_string).collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_command_line_gives_back_its_arguments() {
        let args = vec!["--autostart".to_string(), "--background".to_string()];
        let command = join_command(r"C:\Program Files\Droppy\droppy.exe", &args);

        assert_eq!(
            command,
            r#""C:\Program Files\Droppy\droppy.exe" --autostart --background"#
        );
        assert_eq!(command_args(&command), args);
    }

    #[test]
    fn a_command_line_without_quotes_or_arguments_is_read_too() {
        assert_eq!(
            command_args(r"C:\Droppy\droppy.exe --autostart"),
            vec!["--autostart"]
        );
        assert!(command_args(r#""C:\Droppy\droppy.exe""#).is_empty());
        assert!(command_args("").is_empty());
    }
}
