# Security policy

Droppy runs an AI agent that can read and write files, run commands and use the mouse and keyboard on the user's computer, without asking for permission each time. A flaw in how it does that can hurt real people, so security reports get priority over everything else.

## Reporting a vulnerability

**Please do not open a public issue.** Report it privately through GitHub: on the repository's **Security** tab choose **Report a vulnerability** ([private vulnerability reporting](https://docs.github.com/en/code-security/security-advisories/guidance-on-reporting-and-writing-information-about-vulnerabilities/privately-reporting-a-security-vulnerability)).

Include what you can of:

- the version of Droppy and the system (Windows or macOS version),
- what an attacker can do and what they need for it (a crafted web page, file, MCP server, chat message…),
- steps or a proof of concept to reproduce it.

Reports are answered as soon as possible. Once a fix is released, the advisory is published, crediting you if you wish.

## Supported versions

Droppy is in beta. Only the latest release gets security fixes; installed copies update themselves.

## What counts

In scope, for example:

- content the agent reads (a web page, a file, a tool result, a picture) making it act beyond what the user asked: running commands, sending data out, using the computer;
- escaping the folder a project is limited to, or the path guard (`src-tauri/src/security`);
- reading provider keys or MCP tokens out of the vault, or finding them anywhere outside it;
- script running from imported pictures, SVG or whiteboard HTML outside its sandboxed frame, or a Content Security Policy bypass;
- the updater accepting a package not signed with the release key;
- the launcher, shortcuts or overlays exposing input or the screen to another program.

Out of scope:

- the agent doing what the user asked it to do with the tools the user left switched on;
- what the user's own AI provider or ACP agent does with the data sent to it;
- missing code signing of the installers (known; tracked separately);
- issues needing a computer already controlled by an attacker.

## How Droppy is built to be safe

- Provider secrets live only in a Stronghold vault whose password is in the system keyring.
- File tools go through a native path guard; imported pictures and SVG are sanitized on every use; whiteboard HTML runs in a sandboxed frame with its own CSP.
- Every tool can be switched off per project on the Security tab, and the user can stop the agent at any time (Esc, taking over the mouse).
- Update packages are signed and checked against a public key built into the app.
