/**
 * Sets up OmniVoice's Python environment with `uv` (PyTorch for CUDA or Metal, `omnivoice` pinned); the weights are
 * installed by the app. `src-tauri/src/speech/engine_setup.rs` makes the same environment: change versions in both.
 */
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const engine = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "voice-engines", "omni-voice");
const environment = path.join(engine, ".venv");
const python = path.join(environment, process.platform === "win32" ? "Scripts/python.exe" : "bin/python");

const mac = process.platform === "darwin";
/** PyTorch built for CUDA 12.8 runs on the driver the app already needs for its other GPU engines; a Mac's comes from PyPI with Metal (MPS). */
const TORCH_INDEX = mac ? null : "https://download.pytorch.org/whl/cu128";
const CARD_CHECK = mac ? "torch.backends.mps.is_available(), 'PyTorch sees no Metal device'" : "torch.cuda.is_available(), 'PyTorch sees no CUDA device'";
const PACKAGES = { torch: "2.11.0", torchaudio: "2.11.0", omnivoice: "0.2.1", soundfile: "0.14.0" };

function run(command, args)
{
  const ran = spawnSync(command, args, { cwd: engine, stdio: "inherit" });

  if (ran.error !== undefined || ran.status !== 0) {
    console.error(`voice:omni: \`${command} ${args.join(" ")}\` failed${ran.error ? `: ${ran.error.message}` : ""}.`);
    process.exit(1);
  }
}

if (spawnSync("uv", ["--version"], { stdio: "ignore" }).status !== 0) {
  console.error("voice:omni: uv is not installed; see https://docs.astral.sh/uv/getting-started/installation/");
  process.exit(1);
}

if (!fs.existsSync(python)) {
  run("uv", ["venv", "--python", "3.12", environment]);
}

run("uv", ["pip", "install", "--python", python, `torch==${PACKAGES.torch}`, `torchaudio==${PACKAGES.torchaudio}`, ...(TORCH_INDEX === null ? [] : ["--index-url", TORCH_INDEX])]);
run("uv", ["pip", "install", "--python", python, `omnivoice==${PACKAGES.omnivoice}`, `soundfile==${PACKAGES.soundfile}`]);
run(python, ["-c", `import torch, omnivoice; assert ${CARD_CHECK}`]);

console.log("voice:omni: the OmniVoice engine is ready; install its model in Droppy → Voice.");
