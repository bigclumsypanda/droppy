/**
 * Builds the speech engines for the GPU (the Whisper ear on candle with CUDA; on Windows also the DirectML
 * engine). On Windows nvcc compiles through MSVC's `cl.exe`, so the build runs inside `vcvars64.bat` and tells
 * `cl.exe` to use its standard preprocessor, which the CUDA 13 headers insist on.
 *
 * Usage: pnpm voice:build      builds the engine
 *        pnpm voice:check      its gate: formatting, clippy and tests
 */
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { buildSherpaDirectml, SHERPA_DIRECTML_DLLS } from "./build-sherpa-directml.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const crate = path.join(root, "voice-engines");
const manifest = ["--manifest-path", path.join(crate, "Cargo.toml")];
const checking = process.argv.includes("--check");
/** The gate uses the release profile so it shares the engine's build. */
const steps = checking
  ? [["cargo", "fmt", ...manifest, "--all", "--check"], ["cargo", "clippy", "--release", ...manifest, "--workspace", "--all-targets", "--", "-D", "warnings"], [
    "cargo",
    "test",
    "--release",
    ...manifest,
    "--workspace",
  ]]
  : [["cargo", "build", "--release", ...manifest, "--workspace"]];

function fail(message)
{
  console.error(`voice:build: ${message}`);
  process.exit(1);
}

function findVcvars()
{
  const vswhere = path.join(process.env["ProgramFiles(x86)"] ?? "C:\\Program Files (x86)", "Microsoft Visual Studio", "Installer", "vswhere.exe");

  if (!fs.existsSync(vswhere)) {
    return null;
  }

  const found = spawnSync(vswhere, ["-latest", "-products", "*", "-requires", "Microsoft.VisualStudio.Component.VC.Tools.x86.x64", "-property", "installationPath"], { encoding: "utf8" });
  const vcvars = path.join(found.stdout.trim(), "VC", "Auxiliary", "Build", "vcvars64.bat");

  return fs.existsSync(vcvars) ? vcvars : null;
}

function findCudaOnWindows()
{
  const home = path.join(process.env.ProgramFiles ?? "C:\\Program Files", "NVIDIA GPU Computing Toolkit", "CUDA");

  if (!fs.existsSync(home)) {
    return null;
  }

  const versions = fs.readdirSync(home).filter((name) => /^v\d/u.test(name) && fs.existsSync(path.join(home, name, "bin", "nvcc.exe")));
  const newest = versions.sort((left, right) => left.localeCompare(right, undefined, { numeric: true })).at(-1);

  return newest === undefined ? null : path.join(home, newest);
}

function buildOnWindows()
{
  const vcvars = findVcvars();
  // The CUDA build script looks for the toolkit in CUDA_PATH; the installer does not always set it for every shell.
  const cuda = process.env.CUDA_PATH ?? findCudaOnWindows();

  if (vcvars === null) {
    fail("the MSVC build tools were not found (Visual Studio Build Tools with the C++ workload)");
  }

  if (cuda === null) {
    fail("the CUDA toolkit was not found; install it or set CUDA_PATH");
  }

  const sherpa = path.join(buildSherpaDirectml(), "lib");
  const lines = steps.map((step) => `${step.map((part) => (part.includes(" ") ? `"${part}"` : part)).join(" ")} || exit /b 1`);
  const script = path.join(root, "src-tauri", "target", "voice-engines-build.cmd");

  // A script file keeps the quoting of the two paths with spaces out of cmd's hands.
  fs.mkdirSync(path.dirname(script), { recursive: true });
  fs.writeFileSync(
    script,
    ["@echo off", `call "${vcvars}" >nul`, 'set "CL=/Zc:preprocessor"', `set "CUDA_PATH=${cuda}"`, `set "SHERPA_ONNX_LIB_DIR=${sherpa}"`, `cd /d "${crate}"`, ...lines, ""].join("\r\n"),
  );

  const built = spawnSync("cmd.exe", ["/d", "/c", script], { stdio: "inherit" });

  if (built.status === 0 && !checking) {
    const release = path.join(root, "src-tauri", "target", "voice-engines", "release");

    for (const dll of SHERPA_DIRECTML_DLLS) {
      fs.copyFileSync(path.join(sherpa, dll), path.join(release, dll));
    }
  }

  return built;
}

function buildElsewhere()
{
  for (const step of steps) {
    const ran = spawnSync(step[0], step.slice(1), { cwd: crate, stdio: "inherit" });

    if (ran.status !== 0) {
      return ran;
    }
  }

  return { status: 0 };
}

const built = process.platform === "win32" ? buildOnWindows() : buildElsewhere();

if (built.status !== 0) {
  fail(checking ? "the gate failed" : "the build failed; it needs the CUDA toolkit (nvcc) and a C++ compiler");
}

console.log(checking ? "voice:check: the GPU speech engines pass their gate." : "voice:build: the GPU speech engines are built; choose their models in Droppy → Voice.");
