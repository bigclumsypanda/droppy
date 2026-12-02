//! Only for an authorization URL the application layer has already validated as `https`.

use std::io;

pub fn open_in_browser(url: &str) -> io::Result<()> {
    #[cfg(target_os = "windows")]
    {
        use std::process::Command;
        // `url` can be a remote server's `authorization_endpoint`, so it must never reach a shell: `rundll32
        // url.dll,FileProtocolHandler` opens it without `cmd.exe` re-parsing `&`/`|`/`^` in the query, unlike
        // `cmd /C start "" <url>`.
        Command::new("rundll32")
            .args(["url.dll,FileProtocolHandler", url])
            .spawn()?;
    }

    #[cfg(target_os = "macos")]
    {
        use std::process::Command;
        Command::new("open").arg(url).spawn()?;
    }

    #[cfg(all(unix, not(target_os = "macos")))]
    {
        use std::process::Command;
        Command::new("xdg-open").arg(url).spawn()?;
    }

    Ok(())
}
