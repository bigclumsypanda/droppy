# Contributing to Droppy

Thanks for helping. Bug reports, ideas and pull requests are all welcome. This page says how to set up, what a change must pass and how it is reviewed.

## Before you start

- **Bugs and ideas:** open an issue with the matching template. Search first; a thumbs-up on an existing issue helps more than a duplicate.
- **Larger changes** (a new tool, a new setting page, a change to how turns or speech work): open an issue first and describe the plan, so you don't build something that can't be merged.
- **Security issues:** never in public, see [SECURITY.md](SECURITY.md).

## Setup

You need Node `>=22.13.0`, [pnpm](https://pnpm.io) 11.15.1 (never `npm` or `yarn`), the Rust toolchain pinned in [`rust-toolchain.toml`](rust-toolchain.toml) and the [Tauri 2 prerequisites](https://v2.tauri.app/start/prerequisites/).

```bash
pnpm install
pnpm dev        # the desktop app
pnpm dev:web    # the interface in a browser, with a mock native layer (no Rust needed)
```

The GPU speech engines are optional: `pnpm voice:build` (Windows needs git, Visual Studio's C++ tools and CMake for the DirectML engine) and `pnpm voice:omni`.

## Where things are

- [`CLAUDE.md`](CLAUDE.md) holds the project's rules: the architecture boundaries, code style and the traps that are easy to fall into. It is written for AI coding agents and people alike; read it before your first change.
- [`docs/architecture/`](docs/architecture/) explains each subsystem: the agent's tools, turns, speech, computer use, the companion and more.
- `src/` is the TypeScript app in layers (`Views → Application → Domain → Shared`, enforced by ESLint), `src-tauri/` the Rust side, `voice-engines/` the speech sidecars, `tests/` the frontend tests mirroring `src/`.

## Quality gates

A change is ready when all of these pass locally:

```bash
pnpm check               # typecheck, lint and tests
pnpm check:rust          # cargo fmt --check, clippy -D warnings, Rust tests
pnpm knip                # no dead files, exports or dependencies
pnpm format:check        # dprint for TS/JS, Prettier for the rest
pnpm check:architecture  # folder and file organization rules
pnpm check:module-size   # no module over ~700 lines, no class over 250
```

- Run `cargo` inside `src-tauri`, and never while `pnpm dev` is running (two builds corrupt the incremental artifacts).
- Tests go in `tests/`, mirroring the path of the code under `src/`.
- UI changes follow the shadcn components in `src/Views/Components/Ui` and the rules in the `droppy-ui-design` skill (`.claude/skills/`). Add a screenshot to the pull request.
- Every user-facing string goes through i18next (`src/Views/Translations`).

## Pull requests

- One topic per pull request; keep unrelated refactors out.
- The title says what changes for the user or the code, in the imperative or as a plain statement ("Observer mode hears the computer's sound on macOS").
- Describe how you tested it, on which system.
- By contributing you agree that your contribution is licensed under the project's license, [GPL-3.0-or-later](LICENSE.txt).

## Using AI coding agents

Contributions made with AI coding agents are welcome. The repository is set up for them: `CLAUDE.md` (Claude Code), `AGENTS.md` (Codex, opencode, Copilot and others, pointing to `CLAUDE.md`) and project skills in `.claude/skills` and `.agents/skills`. You stay responsible for every line: read and run what the agent wrote before opening the pull request.
