# Droppy — instructions for coding agents

The project's instructions live in [`CLAUDE.md`](CLAUDE.md). Read it in full before any change: it holds the commands, the quality gates, the architecture boundaries and the rules every task follows. How each subsystem works is in [`docs/architecture/`](docs/architecture/).

The essentials, in case you read nothing else:

- Package manager is **pnpm** (never `npm`/`yarn`); Node `>=22.13.0`; Rust pinned in `rust-toolchain.toml`.
- Gates before a change is done: `pnpm check`, `pnpm check:rust`, `pnpm knip`, `pnpm format:check`, `pnpm check:architecture`, `pnpm check:module-size`.
- Run `cargo` only inside `src-tauri`, and never while `pnpm dev` is running.
- Tests live in `tests/`, mirroring `src/`; never under `src/**`.
