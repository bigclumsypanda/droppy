//! A program the system starts may get a bare `PATH`; each system fills in the user's own once at start, before any
//! thread reads the environment.

#[cfg(not(target_os = "macos"))]
mod inherited;
#[cfg(target_os = "macos")]
mod macos;

pub trait SearchPath {
    /// None to keep this process's own.
    fn user_path(&self) -> Option<String>;
}

pub fn current() -> Box<dyn SearchPath> {
    #[cfg(target_os = "macos")]
    return Box::new(macos::LoginShell);

    #[cfg(not(target_os = "macos"))]
    return Box::new(inherited::Inherited);
}

/// Called first thing, while Droppy has one thread.
pub fn adopt() {
    let Some(user) = current().user_path() else {
        return;
    };
    let own = std::env::var_os("PATH").unwrap_or_default();

    if let Some(merged) = merged(&user, &own.to_string_lossy()) {
        std::env::set_var("PATH", merged);
    }
}

/// None when nothing would change.
fn merged(user: &str, own: &str) -> Option<String> {
    let mut folders: Vec<&str> = Vec::new();

    for folder in user.split(':').chain(own.split(':')) {
        if !folder.is_empty() && !folders.contains(&folder) {
            folders.push(folder);
        }
    }

    let joined = folders.join(":");

    (joined != own).then_some(joined)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_users_folders_come_first_each_once() {
        assert_eq!(
            merged("/opt/homebrew/bin:/usr/bin", "/usr/bin:/bin").as_deref(),
            Some("/opt/homebrew/bin:/usr/bin:/bin")
        );
        assert_eq!(merged("/usr/bin:/bin", "/usr/bin:/bin"), None);
        assert_eq!(merged("", "/usr/bin").as_deref(), None);
    }
}
