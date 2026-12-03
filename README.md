<div align="center">

<img src="public/logo.png" alt="Droppy" width="128" height="128" />

# Droppy

**A local, voice-first desktop assistant you talk to.**

Droppy listens, answers out loud, shows what words can't on a whiteboard, works in a folder you choose and can use your computer, with the AI model of your choice.

[![Latest release](https://img.shields.io/github/v/release/bigclumsypanda/droppy?include_prereleases&label=release)](https://github.com/bigclumsypanda/droppy/releases/latest)
[![License: GPL-3.0-or-later](https://img.shields.io/badge/license-GPL--3.0--or--later-blue)](LICENSE.txt)
![Platforms: Windows, macOS](https://img.shields.io/badge/platforms-Windows%20%7C%20macOS-lightgrey)

[Website](https://bigclumsypanda.github.io/droppy/) · [Download](#install) · [Features](#features) · [Privacy](#privacy) · [Build from source](#build-from-source) · [Contributing](CONTRIBUTING.md)

</div>

<!-- A screenshot or short GIF of a conversation goes here: docs/images/droppy.png -->

> [!NOTE]
> Droppy is in **beta**. Expect rough edges, and expect things to change between releases.

## Features

- **Voice first.** Every answer is spoken by a local text-to-speech voice, with captions timed on the audio. You can talk over it, and it listens through a local speech recognizer.
- **A companion with a face.** Droppy is a small animated character that shows how it feels, reacts when you poke, drag or shake it, and comes with shapes, animals and a wardrobe.
- **A whiteboard.** Under the chat Droppy shows what is easier seen than heard: code, diagrams, tables, pictures and pages.
- **Works in your folder.** It reads and edits files, runs commands, searches and reads the web, and uses MCP servers and skills, in the folder you pick for a project.
- **Uses your computer.** On Windows and macOS it can look at the screen, click, type and arrange windows while a glow shows that it is in control. Press **Esc**, or take the mouse in the program it works in, to stop it.
- **Observer mode.** It can watch your screen and hear your computer's sound while you work, and comment when it is useful.
- **Your choice of AI.** OpenAI, Anthropic, Google, OpenRouter and other providers with your own key, a local OpenAI-compatible server, or an agent on your computer such as Claude Code through the Agent Client Protocol (ACP).
- **Summon it from anywhere.** A launcher bar opens with a double tap of a key or a shortcut, and Droppy can float over your other windows.

## Install

Download the installer for your system from the [latest release](https://github.com/bigclumsypanda/droppy/releases/latest).

| System                | File                                  |
| --------------------- | ------------------------------------- |
| Windows 10 / 11 (x64) | `Droppy_<version>_Beta_x64-setup.exe` |
| macOS (Apple Silicon) | `Droppy_<version>_Beta_aarch64.dmg`   |

The installers are not signed with a code-signing certificate yet:

- **Windows:** SmartScreen may say it protected your PC. Choose **More info → Run anyway**. Droppy installs for your user only, without administrator rights.
- **macOS:** open the app once with **right-click → Open**, or allow it in **System Settings → Privacy & Security**. Droppy asks for the microphone, screen recording, Accessibility and Input Monitoring on its first screen; each can be skipped.

On first launch a short setup downloads the speech models and lets you pick a voice, Droppy's look and the AI it thinks with. Installed copies update themselves from the releases of this repository.

### Requirements

- 1–5 GB of free disk space for the speech models, depending on the recognizer and voice you pick.
- An AI provider key, a local model server, or an ACP agent such as Claude Code installed on your computer.
- Optional: an NVIDIA card (CUDA), any DirectX 12 card on Windows (DirectML) or Apple Silicon (Metal) makes speech faster and enables the most natural voices. Everything also runs on the CPU.

## Privacy

- **Speech stays on your computer.** Listening and speaking run locally; no audio is sent anywhere.
- **The AI is the one you choose.** What you say and what the agent reads go to the AI provider you configured. With a local server and the web tools switched off, nothing leaves your computer.
- **The web tools reach the web.** Searches go to public search engines (Yahoo, Bing, DuckDuckGo, Wikipedia) and pages are fetched from their sites: they see the search words and the page addresses, never your keys. They can be switched off per project on the Security tab.
- **Keys are kept in a secure vault** (Stronghold, its password in the system keyring), never in plain files, the database or chat history.
- **You can always see and stop it.** The glow and the floating Droppy show when it uses your computer; Esc stops it.

## Build from source

You need Node `>=22.13.0`, [pnpm](https://pnpm.io) 11.15.1, the Rust toolchain pinned in [`rust-toolchain.toml`](rust-toolchain.toml) and the [Tauri 2 prerequisites](https://v2.tauri.app/start/prerequisites/) for your platform.

```bash
pnpm install
pnpm dev        # the desktop app (Tauri + Vite)
pnpm dev:web    # the interface in a browser, with a mock native layer
```

The optional GPU speech engines live in [`voice-engines/`](voice-engines/) and are built with `pnpm voice:build` (and `pnpm voice:omni` for the OmniVoice engine). How the pieces fit together is in [`docs/architecture/`](docs/architecture/).

## Contributing

Bug reports, ideas and pull requests are welcome. Read [CONTRIBUTING.md](CONTRIBUTING.md) for the setup, the quality gates and how changes are reviewed. Report security issues privately, as described in [SECURITY.md](SECURITY.md).

## License

Copyright © 2026 Andrii Plaksin. Droppy is free software: you can redistribute it and/or modify it under the terms of the [GNU General Public License](LICENSE.txt), version 3 or (at your option) any later version. [`THIRD_PARTY_NOTICES.txt`](THIRD_PARTY_NOTICES.txt) lists the components it bundles and their licenses.
