# Building and releasing

How the desktop builds, installers, signing, the app icon and the runtime identity work. The everyday commands are in [CLAUDE.md](../../CLAUDE.md).

## Voice engines

`pnpm voice:build` / `pnpm voice:omni` prepare the voice engines. On Windows `voice:build` first builds sherpa-onnx with DirectML once (`scripts/build-sherpa-directml.mjs`: git, Visual Studio's C++ tools and CMake; kept in `src-tauri/target/sherpa-directml`); a running Droppy holding the engine's DLLs makes it fail (`os error 32`): quit it first.

## macOS development signing

On macOS cargo runs builds through `scripts/macos-dev-run.sh` (`src-tauri/.cargo/config.toml`): it signs the debug build with the "Apple Development" certificate, else the local "Droppy Development" one (`scripts/macos-dev-certificate.sh`), so a rebuild stays the program the keychain and Privacy & Security know. An ad-hoc build is a new program every time (the vault password is asked again, permissions are lost); only a team certificate keeps the keychain quiet.

## Cargo setup

Cargo runs inside `src-tauri`, not with `--manifest-path` from the root: `src-tauri/.cargo/config.toml` (the linker, `rust-lld` on Windows) is read only there, so a build from elsewhere links differently and rebuilds every dependency. The library is an `rlib` only, and dependencies keep line tables only (`profile.dev.package."*"`). x86-64 builds have AVX2 and FMA on (`src-tauri/.cargo/config.toml`), as candle picks its fast kernels at compile time.

## Releases

`.github/workflows/release.yml` builds the Windows and macOS installers on a `v*` tag (the version in `package.json`, `tauri.conf.json` and `Cargo.toml` must match it) and publishes them as a release of this repository, a draft until every platform has uploaded. Release notes come from the annotated tag's message.

The updater is on: `bundle.createUpdaterArtifacts` `true`, `plugins.updater.pubkey` the minisign public key, `APP_UPDATE_CONFIG.configured` `true`; the three go on and off together. Every release signs its update packages with the private half (repository secrets `TAURI_SIGNING_PRIVATE_KEY` and `TAURI_SIGNING_PRIVATE_KEY_PASSWORD`; the owner keeps the key outside the repository), and the publish job writes `latest.json`, which installed copies read from the latest release. Installed copies accept only packages signed with that key: losing or rotating it strands every installed copy. The repository must be public for installed copies to see updates.

## Website

`site/` is the website, https://bigclumsypanda.github.io/droppy/: its own package (Vite, plain TypeScript) that draws the live companion from the app's `src/` through the `@` alias. `.github/workflows/pages.yml` builds it and publishes it to GitHub Pages on a push to `main` that touches `site/` or `src/` (Pages source: GitHub Actions). Installer links, sizes and the version are read from `releases/latest` in the visitor's browser, so a release needs no rebuild; when the API does not answer, the buttons open the releases page. The film is `site/public/film/droppy.mp4` with its `poster.jpg`. ESLint and Knip skip `site/`; it is type-checked by its own build (`pnpm --dir site build`).

## Windows installer

`pnpm build:installer` builds it here with the speech engines inside (`scripts/build-installer.mjs`: `pnpm voice:build`, the two GPU engine programs, OmniVoice's script and voice packs, `uv` and the Claude Code ACP adapter (downloaded once into `src-tauri/target/acp-adapter/`), staged in `src-tauri/target/installer-engines/` and laid beside `Droppy.exe` by a configuration merged over `tauri.conf.json` for that build only; `--stage` only stages). `pnpm tauri build --bundles nsis` (the release, without engines) gives `src-tauri/target/release/bundle/nsis/Droppy_<version>_x64-setup.exe`, per user, unsigned without a certificate.

Its look is `src-tauri/installer/`: `hooks.nsh` (Tauri's `installerHooks`: Droppy's welcome/finish words on Modern UI's white page) and the sidebar and header pictures drawn by `art.py` at twice their layout size (a DPI-aware installer shrinks them smoothly; it reads the drop from the app icon, so rerun it after changing the icon).

## App icon

The master is `src-tauri/icons/app-icon.svg` (flat layers, a white tile in the box 64 to 960 of 1024, the drop's halves as groups `tip` and `belly`); `pnpm tauri icon src-tauri/icons/app-icon.svg` draws every size, and `public/logo.png` is a copy of `icons/128x128@2x.png`.

## Runtime identity

Identifier `app.droppy.desktop`, database `droppy.db`, keyring `app.droppy.desktop`/`droppy.stronghold.vault.key` (`src-tauri/src/identity.rs`, `commands/db.rs`, `security/vault`). Changing them moves where data and keys live.

## Building installers locally

With `createUpdaterArtifacts` on, `pnpm tauri build` and `pnpm build:installer` sign the update packages and stop without the private key. Point the two variables at the owner's key files first (PowerShell):

```powershell
$env:TAURI_SIGNING_PRIVATE_KEY = Get-Content -Raw "$HOME\.tauri\droppy-updater.key"
$env:TAURI_SIGNING_PRIVATE_KEY_PASSWORD = Get-Content -Raw "$HOME\.tauri\droppy-updater.key.password"
```
