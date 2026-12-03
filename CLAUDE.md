# Droppy

**Droppy** is a local, voice-first desktop assistant and learning chat. Its companion, also called Droppy (a small 3D blob with a face, shapes and a wardrobe), speaks through a local text-to-speech voice and listens through Whisper. The agent never writes a reply: it speaks (`say`), shows things on a whiteboard under the chat (`show_*`), works in a folder the user chose (files, shell, web, MCP servers, skills) and can drive the user's computer (`screen_*`) while a floating Droppy and a glow show that it does.

This file holds the rules for every task. How each subsystem works is in [`docs/architecture/`](docs/architecture/) — read the page for the area you touch before changing it.

## Core principles

1. **Voice first** — every answer is spoken, with captions timed on the audio; the whiteboard shows what words cannot.
2. **Local first** — speech runs on the user's machine; AI runs against a provider of the user's choice, local ones included.
3. **The agent is a spoon, not a plugin** — its tools (files, shell, desktop) are built in, cheap for small models, and ask for no permission prompts; the user can always see what it does and stop it (Esc).
4. **No executable content** — imported pictures and SVG are untrusted and sanitized on every use; HTML on the whiteboard runs in a sandboxed frame.

## Tech stack

| Layer          | Technology                                                                                                                                                          |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Desktop shell  | Tauri 2 + Rust backend                                                                                                                                              |
| Frontend       | React + TypeScript + Vite, Tailwind                                                                                                                                 |
| UI             | shadcn/ui, assistant-ui (chat), CodeMirror, react-resizable-panels                                                                                                  |
| AI runtime     | browser `@earendil-works/pi-agent-core` agent + `@earendil-works/pi-ai` providers in TypeScript; ACP agents (Claude Code and others) as a second runtime            |
| Speech         | Sidecars under `voice-engines/` (OmniVoice in Python, the Whisper ear on candle, the DirectML engine on sherpa-onnx) over framed stdio; Supertonic, Parakeet and Whisper in the app |
| Companion      | WebGL shaders drawn every frame (`CompanionRenderer`), a flat 2D fallback                                                                                           |
| Storage        | SQLite `droppy.db` (projects, chats, providers, preferences, agent library); file bytes in a native content-addressed store                                        |
| Secrets        | Stronghold vault, its password in the OS keyring                                                                                                                    |
| Localization   | i18next (EN-only, extensible)                                                                                                                                       |

## Commands

- Package manager is **pnpm 11.15.1**, Node `>=22.13.0`. Never use `npm`/`yarn`.
- `pnpm dev` (Tauri + Vite), `pnpm dev:web` (browser + mock native bridge, no Rust), `pnpm build:web`, `pnpm build:no-bundle`, `pnpm voice:build` / `pnpm voice:omni` (voice engines).
- Frontend gate: `pnpm check` = `typecheck`, `lint` (ESLint on 4 threads) and `test` side by side, each reporting even when another fails. Rust gate: `pnpm check:rust` (fmt --check + clippy `-D warnings` + tests). Rust is pinned in `rust-toolchain.toml`.
- Not part of `pnpm check`, run them explicitly: `pnpm knip` (dead files, exports, dependencies; exit 1 means findings), `pnpm format:check`, `pnpm check:architecture`, `pnpm check:module-size`.
- Single test file: `pnpm exec vitest run <path>`; single test: add `-t "<name>"`.
- Formatting: `pnpm format` — **dprint** for TypeScript/JavaScript (`dprint.json`: Allman declaration braces, same-line control flow, always-braced bodies, 200-column lines), **Prettier** for the rest.
- CI on pull requests (`.github/workflows/ci.yml`) is not switched on yet: run every gate locally before calling a task done.
- Installers, signing, the icon and the runtime identity: [build-and-release.md](docs/architecture/build-and-release.md).

## Build traps

- **Run cargo inside `src-tauri`**, not with `--manifest-path` from the root: `src-tauri/.cargo/config.toml` (the linker) is read only there; a build from elsewhere rebuilds every dependency.
- **Never run `cargo` while `pnpm dev` is up or rebuilding**: two builds corrupt the incremental artifacts (`LNK1120` / `rust-lld: undefined hidden symbol`); stop dev and run `cargo clean -p droppy`.
- A running Droppy holds the DirectML engine's DLLs, so `pnpm voice:build` fails with `os error 32`: quit it first.
- Inside the Claude desktop app, start the app with `scripts/dev-outside-claude.ps1`: that sandbox gives Droppy a virtualized AppData, which its path guard refuses.
- On macOS a debug build must stay signed with the same certificate (`scripts/macos-dev-run.sh`); an ad-hoc build loses the keychain and permissions on every rebuild.
- The runtime identity (`app.droppy.desktop`, `droppy.db`, the keyring entry) decides where data and keys live: never change it casually. The updater's public key (`plugins.updater.pubkey`) is never changed: installed copies accept only updates signed with its private half.

## Static analysis — keep it at zero

- `pnpm typecheck` (`tsc -b`) and `pnpm lint`. TS is strict with `noUnusedLocals`/`noUnusedParameters`, `noUncheckedIndexedAccess` and `verbatimModuleSyntax`; type-aware ESLint with `import-x/no-cycle`.
- Run Knip after adding or removing files, exports or dependencies.
- `pnpm check:module-size` fails on a hand-written module over ~700 lines or a class over **250 lines** unless `scripts/module-size-allowlist.json` gives a reason; `pnpm check:architecture` refuses catch-all `utils`/`helpers`/`common`/`misc`/`services` folders and a file that mixes a class with top-level consts or types (move those to the feature's `Config`/`Interfaces`/`Types`).

## Architecture boundaries (lint-enforced)

Top-level modules under `src/`: `Views` (presentation — `Components`/`Containers`/`Pages`/`Hooks`/`Models`/`Providers`/`Layouts`/`Translations`/`Lib`/`Config`), `Application` (use cases + `Ports`), `Domain` (pure model), `Infrastructure` (native, persistence and AI adapters), `Shared` (business-agnostic helpers) and `Composition` (the composition root). Folders are PascalCase. Dependencies point `Views → Application → Domain → Shared`, `Composition → Application/Domain/Shared/Infrastructure`, `Infrastructure → Application/Ports/Domain/Shared`.

- `src/Domain/**` is pure TypeScript.
- Only `src/Infrastructure/Native/Tauri/**` imports `@tauri-apps/*`; everything else goes through the typed `NativeBridge` ports (`src/Application/Ports/**`). `src/main.tsx` is the only entry that composes `Views` + `Composition`.
- Views feature slices (`FEATURES` in `eslint.config.js`) do not import each other's internals.
- Path alias `@/*` → `src/*`.
- Native code that differs by system is a trait with Windows and macOS implementations and an `unsupported` one elsewhere (`src-tauri/src/system`, `desktop`).

## Rules that are easy to break

- **Words.** To the agent, in the guide, the interface and the code, the area under the chat and what Droppy shows there are **the whiteboard**. "Screen" means only the user's real screen; nothing is a "stage". The companion's preview on the Droppy page and in the setup is its portrait (`CompanionPortrait`).
- **Tools.** Tool names live in `Application/Agents/Config/AgentToolNames.ts`, the system prompt's fixed sections in `Config/AgentInstructions.ts`. Every tool runs through `DroppyToolExecutorFactory` and has a switch on the Security tab (`ToolSwitchConfig`; `say` is locked). A chat keeps every tool it was told of declared, refused when switched off, so its cached beginning holds: never change the declared tool set of a begun chat. See [agent-tools.md](docs/architecture/agent-tools.md).
- **`say` is never refused.** Its words were heard while streaming, and a refusal makes the agent say them again: an unknown feeling is read as its nearest, an over-long line is cut and the agent told. Only `say` is spoken.
- **One turn machine.** Every message for the agent and every stop goes through `TurnMachine` (a table test per rule) and the chat's `TurnConductor`; never start or stop a turn around it. See [agent-turns.md](docs/architecture/agent-turns.md).
- **ACP and Claude.** Droppy never offers a Claude sign-in nor holds Claude credentials; Claude Code runs on the user's own `claude` and its own sign-in. See [acp-mode.md](docs/architecture/acp-mode.md).
- **New settings.** `SpeechSettingRows` and its nested tables are typed over every field: a new setting does not build without its line in the settings report (`AppSettingsReport`).
- **Tests that pin docs.** The `droppy-setup` skill's `.mcp.json` examples are checked against `WorkspaceMcpConfig`; `droppy-computer-use` must name exactly the screen tools and actions there are.
- **Overlays stay in recordings** unless the user switched them out: never hide `droppy` or `glow` for a moment (it blinks on a recording). On macOS a shown panel would take every key from the program in front; it takes the keyboard only when asked or clicked.
- **The main webview is not throttled while hidden** (`backgroundThrottling: "disabled"`): the agent runs there.
- **Speech engines.** One recognizer is loaded at a time. Whisper's int8 files crash ONNX Runtime's DirectML (it uses the full-precision ones). `SHERPA_ONNX_DML_DEVICE_ID` must be set when the engine starts: sherpa's C runtime does not see a variable set later. See [speech.md](docs/architecture/speech.md).

## Credentials & auth

- Provider secrets live only in the Stronghold vault, through the Pi `CredentialStore` adapter; never in localStorage, SQLite, project data or chat history. `modify` is serialized per provider and commits through a native compare-and-set revision.
- Inference runs in the webview, so a key exists transiently in renderer memory; secure storage protects keys at rest.
- Subscription OAuth flows stay behind the auth-only `PiAuthHelperPort`; provider and model state has one source, `PiProviderRegistry`. Keyless OpenAI-compatible endpoints never get a fabricated `Authorization` header.
- MCP OAuth tokens live in the vault under the server's key; opening a project never opens the browser.

## Data

- The schema is the chain in `Application/Persistence/Config/Migrations.ts`, starting at the Droppy baseline (version 1). Until the first release it may be rewritten freely; from then on it is append-only (a change is a new `version: N + 1` step).
- Projects are rows (name, folder, order, agent configuration, file library); chats belong to a project. Deleting a chat deletes its messages, tool events and attachments (with the pictures in its turns' replays); deleting a project deletes its chats. A deleting batch overwrites what it deletes (`PRAGMA secure_delete`) and gives the room back (`runTransaction` `compact`: `VACUUM` in the background, `commands/db.rs`). A project's files are kept once by hash in the native file store (`src-tauri/src/persistence/file_store.rs`).
- Skills and remote MCP servers are defined once for the app (`AgentLibraryStore`); a project stores only its switches.

## Testing

- Frontend tests live in `tests/`, mirroring `src/`; shared setup and fakes in `tests/Support/` (`@test/*`). Never colocate tests under `src/**`.
- Vitest: `*.test.ts` run in node, `*.test.tsx` in jsdom. Workers run without per-file isolation, so module state survives between files: use unique fixture values (`pnpm test:isolated` rules a leak out).
- Keep the boundary suites green: `tests/Support/mcp-boundary.test.ts`, `pi-auth-boundary.test.ts`, `pi-runtime-boundary.test.ts`, `credential-leak.test.ts`, `capabilities.test.ts`, `csp.test.ts`.
- `tests/Support/MissingTranslationGuard.ts` fails any test that renders a key the English resources lack.
- Check UI work in the running app: `tauri-plugin-mcp-bridge` (debug builds) lets the `tauri-test` MCP server (`@hypothesi/tauri-mcp-server`) take screenshots, read the DOM, click and type; start `pnpm dev`, then `driver_session`. Test in a new chat, and leave the user's companion look and settings as they were.

## UI guidelines

Load the project skill **`droppy-ui-design`** before visual UI work; it says how **`frontend-design`** applies inside the shadcn tokens, and **`web-design-guidelines`** is run over changed files before handing over.

A choice is shown whole, never folded into a select: `ChoiceGroup` (radio semantics, a sign and a word or two; `tiles` in rows as even as the width allows, `ChoiceColumns`, or a `list` for long names; `compact` in the side panel), used for voices, effects, devices, where models run, languages and time-outs, on the settings pages, the first-run setup and the side panel alike; model rows are `SpeechModelRow` in both the setup and the settings.

shadcn/ui is the base for every surface: reuse `src/Views/Components/Ui/**`, add missing pieces with `pnpm dlx shadcn@latest add <component>` (then fix its `cn` import to `@/Views/Lib/Cn/cn`, remove a bogus `cn` dependency if one appears, and trim unused exports), and write custom markup only where shadcn has nothing, with semantic tokens. Third-party UI vendored as source lives in `src/Views/Components/Vendor/<Library>/**`, kept as upstream wrote it and exempt from knip, module size, ESLint and the formatter.

## Release CSP

The release CSP is `style-src 'self'` plus Tauri's per-load nonce; `InlineStyleNonce` (`Views/Lib/Csp`) hands the nonce to libraries that create `<style>` at runtime, and styles set from script go through the CSSOM (`element.style.cssText`), never a `style` attribute in markup. Whiteboard frames are served from the `droppyframe:` scheme with their own CSP (`whiteboard.rs`). Check a release build (`pnpm build:no-bundle`) for CSP reports after adding UI libraries.

## Code guidelines

Code in any language follows the TypeScript code rules (`typescript-code-rules` skill); another language adds its own idioms on top.

Language: code, comments, tests and docs are English. Other languages appear only as language data (voice packs, per-language word lists and prompts), and logic tied to a language covers several (English, Spanish, French, German, Russian), never one; a per-language prompt is kept only where it measured better than the English one.

Comments: only where they are critical (a non-obvious why, an invariant, a platform trap, a unit or range); never a retelling of the code or of how it came to be. Dry and short.

## How it works

One page per subsystem in `docs/architecture/`. Keep the page current when you change its area, and keep this file to rules that hold for every task.

| Page                                                              | Covers                                                                                                                    |
| ----------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| [agent-tools.md](docs/architecture/agent-tools.md)                | the tool set, background jobs, the web, audio and video files, tool switches, action blocks, built-in skills, MCP sign-in |
| [agent-turns.md](docs/architecture/agent-turns.md)                | the turn machine and steering, how a turn ends, compaction                                                                |
| [chat.md](docs/architecture/chat.md)                              | the two modes, the queue, side panels, chat titles, spoken whiteboards, opening a chat, the whiteboard out of sight       |
| [speech.md](docs/architecture/speech.md)                          | speaking a turn, where speech runs (CPU, CUDA, DirectML, Metal), voice effects, the engines                               |
| [computer-use.md](docs/architecture/computer-use.md)              | the `screen_*` tools, programs, windows, waiting, the clipboard, the user taking over                                     |
| [acp-mode.md](docs/architecture/acp-mode.md)                      | ACP agents running the chat's turns with Droppy's tools                                                                   |
| [companion.md](docs/architecture/companion.md)                    | the companion's look, frame, interaction and handling; see also [companion-map.md](docs/companion-map.md)                 |
| [desktop-shell.md](docs/architecture/desktop-shell.md)            | the floating Droppy and glow, tray, global and prompt shortcuts, launcher, startup                                        |
| [observer-mode.md](docs/architecture/observer-mode.md)            | watching the screen and hearing the computer's sound                                                                      |
| [first-run-setup.md](docs/architecture/first-run-setup.md)        | permissions, voice, look and AI steps of the setup                                                                        |
| [build-and-release.md](docs/architecture/build-and-release.md)    | voice engine builds, signing, installers, the icon, the updater, the runtime identity                                     |

## Repository map

> Keep this map current when a top-level module or purpose folder changes. `AGENTS.md` only points other agents here.

```text
droppy/
├─ src/
│  ├─ main.tsx                      # entry: the app, or an overlay view (droppy, glow) by window
│  ├─ Views/                        # Pages, Containers, Components (Ui = shadcn), Hooks, Models (Voice: companion, speech, captions, whiteboard), Providers, Layouts, Translations, Lib
│  ├─ Application/                  # Agents (tools, Pi runtime, ACP agents), Chat, Speech, Mcp, Providers, Persistence, Projects, Preferences, Workspace, AgentLibrary, Security, Pictures, Ports, Updates, Diagnostics, Errors, Bootstrap
│  ├─ Domain/                       # Mention directives, Project, Svg (canonical-subset parser, fonts)
│  ├─ Infrastructure/               # Native/{Tauri,Mock}, Ai/Pi, Mcp, Http, Web
│  ├─ Composition/                  # NativeBridgeFactory, runtime detection
│  └─ Shared/                       # Geometry, Language, Lib
├─ src-tauri/installer/             # the Windows installer's look: hooks.nsh, art.py and its pictures
├─ src-tauri/src/                   # commands/ (IPC), speech/, desktop/ (computer use), overlay/, droppy_menu.rs, tray.rs, scratch.rs, sound/, media/, launcher/, system/, startup.rs, whiteboard.rs, workspace/, security/ (path guard, vault), persistence/, render/ (SVG → PNG), filesystem/
├─ docs/                            # architecture/ (one page per subsystem), companion-map.md
├─ site/                            # the website (GitHub Pages, .github/workflows/pages.yml); draws the companion from src/
├─ voice-engines/                   # speech sidecars: OmniVoice (Python), the Whisper ear (candle), the DirectML engine (sherpa-onnx)
├─ tests/                           # Vitest, mirroring src/ + Support/
├─ scripts/                         # quality gates, release, voice engine setup
└─ .claude/skills/, .agents/skills/ # project skills, the same set for both: droppy-ui-design, frontend-design, web-design-guidelines, shadcn, tauri, typescript-code-rules, ponytail (+ -review, -audit, -debt, -gain, -help; MIT, from github.com/DietrichGebert/ponytail)
```
