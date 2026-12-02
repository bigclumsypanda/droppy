/**
 * Builds the Windows installer with the speech engines inside. The DirectML engine's DLLs go in a folder of their
 * own, so no other program finds this `onnxruntime.dll` beside Droppy. The ACP adapter's archive also holds
 * Anthropic's `claude.exe`, which is left out: the adapter runs on the user's own Claude Code. The engines are laid
 * beside `Droppy.exe` by a configuration merged for this build only: the tag-triggered release has no CUDA toolkit.
 *
 * Usage: pnpm build:installer            builds the engines, then the installer
 *        pnpm build:installer --stage    only stages what exists and writes the configuration
 */
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { SHERPA_DIRECTML_DLLS } from "./build-sherpa-directml.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const tauri = path.join(root, "src-tauri");
const built = path.join(tauri, "target", "voice-engines", "release");
const omni = path.join(root, "voice-engines", "omni-voice");
/** Relative to `src-tauri`, as the configuration names it. */
const STAGE = "target/installer-engines";
const stage = path.join(tauri, STAGE);
const staging = process.argv.includes("--stage");
const PROGRAMS = ["droppy-whisper-ear.exe"];
/** `EngineProcess::command` looks in this folder. */
const DIRECTML_ENGINE = { folder: "droppy-onnx-engine", files: ["droppy-onnx-engine.exe", ...SHERPA_DIRECTML_DLLS] };
/** Its version follows `ACP_FALLBACK_REGISTRY`. */
const ACP_ADAPTER = { version: "0.113.0", program: "claude-agent-acp.exe" };
const ACP_ARCHIVE = `claude-agent-acp-windows-${process.arch === "arm64" ? "arm64" : "x64"}.zip`;

function fail(message)
{
  console.error(`build:installer: ${message}`);
  process.exit(1);
}

function run(command, args)
{
  const ran = spawnSync(command, args, { cwd: root, stdio: "inherit", shell: process.platform === "win32" });

  if (ran.status !== 0) {
    fail(`\`${command} ${args.join(" ")}\` failed`);
  }
}

function findUv()
{
  const found = spawnSync(process.platform === "win32" ? "where.exe" : "which", ["uv"], { encoding: "utf8" });
  const first = found.status === 0 ? found.stdout.split(/\r?\n/u).find((line) => line.trim() !== "") : undefined;

  return first === undefined ? null : first.trim();
}

async function acpAdapter()
{
  const cache = path.join(tauri, "target", "acp-adapter", `v${ACP_ADAPTER.version}`);
  const archive = path.join(cache, ACP_ARCHIVE);
  const program = path.join(cache, ACP_ADAPTER.program);

  if (fs.existsSync(program)) {
    return program;
  }

  fs.mkdirSync(cache, { recursive: true });

  if (!fs.existsSync(archive)) {
    const url = `https://github.com/agentclientprotocol/claude-agent-acp/releases/download/v${ACP_ADAPTER.version}/${ACP_ARCHIVE}`;
    console.log(`build:installer: downloading ${url}`);
    const answer = await fetch(url);

    if (!answer.ok) {
      fail(`the ACP adapter could not be downloaded (${answer.status})`);
    }

    fs.writeFileSync(`${archive}.part`, Buffer.from(await answer.arrayBuffer()));
    fs.renameSync(`${archive}.part`, archive);
  }

  // Only the adapter: the archive's claude.exe is Anthropic's program, which Droppy does not ship.
  const tar = path.join(process.env.SystemRoot ?? "C:\\Windows", "System32", "tar.exe");
  const extracted = spawnSync(tar, ["-xf", archive, "-C", cache, ACP_ADAPTER.program], { stdio: "inherit" });

  if (extracted.status !== 0 || !fs.existsSync(program)) {
    fail(`${ACP_ADAPTER.program} could not be taken out of ${archive}`);
  }

  return program;
}

if (process.platform !== "win32") {
  fail("the installer with the engines is made on Windows");
}

if (!staging) {
  run("node", [path.join(root, "scripts", "build-voice-engine.mjs")]);
}

const uv = findUv();

if (uv === null) {
  fail("uv is not installed; see https://docs.astral.sh/uv/getting-started/installation/");
}

for (const program of [...PROGRAMS, ...DIRECTML_ENGINE.files]) {
  if (!fs.existsSync(path.join(built, program))) {
    fail(`${program} is not built; run pnpm voice:build`);
  }
}

fs.rmSync(stage, { recursive: true, force: true });
fs.mkdirSync(path.join(stage, "omni-voice"), { recursive: true });

for (const program of PROGRAMS) {
  fs.copyFileSync(path.join(built, program), path.join(stage, program));
}

fs.mkdirSync(path.join(stage, DIRECTML_ENGINE.folder), { recursive: true });

for (const file of DIRECTML_ENGINE.files) {
  fs.copyFileSync(path.join(built, file), path.join(stage, DIRECTML_ENGINE.folder, file));
}

fs.copyFileSync(uv, path.join(stage, "uv.exe"));
fs.copyFileSync(path.join(omni, "engine.py"), path.join(stage, "omni-voice", "engine.py"));
fs.cpSync(path.join(omni, "voices"), path.join(stage, "omni-voice", "voices"), { recursive: true });
fs.mkdirSync(path.join(stage, "acp", "claude-agent-acp"), { recursive: true });
fs.copyFileSync(await acpAdapter(), path.join(stage, "acp", "claude-agent-acp", ACP_ADAPTER.program));

// A merged configuration replaces the resource list whole: the base list comes first, where Tauri lays it (`..` as `_up_`).
const base = JSON.parse(fs.readFileSync(path.join(tauri, "tauri.conf.json"), "utf8"));
const resources = Object.fromEntries((base.bundle?.resources ?? []).map((file) => [file, file.replaceAll("..", "_up_")]));

for (const file of [...PROGRAMS, "uv.exe"]) {
  resources[`${STAGE}/${file}`] = file;
}

resources[`${STAGE}/omni-voice/`] = "omni-voice/";
resources[`${STAGE}/${DIRECTML_ENGINE.folder}/`] = `${DIRECTML_ENGINE.folder}/`;
resources[`${STAGE}/acp/`] = "acp/";

const overlay = path.join(stage, "tauri.engines.json");
fs.writeFileSync(overlay, `${JSON.stringify({ bundle: { resources } }, null, 2)}\n`);
console.log(`build:installer: the engines are staged in ${stage}`);

if (!staging) {
  run("pnpm", ["tauri", "build", "--bundles", "nsis", "--config", overlay]);
  console.log("build:installer: the installer is in src-tauri/target/release/bundle/nsis/");
}
