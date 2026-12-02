/**
 * sherpa-onnx publishes no DirectML build for Windows. Two source changes: the DirectML session takes the adapter
 * named by `SHERPA_ONNX_DML_DEVICE_ID` (the DXGI index) instead of always 0, and ONNX Runtime 1.24.4 and DirectML
 * 1.15.4 (the versions the models were measured with) replace 1.14.1 and 1.15.0. Built once into
 * `src-tauri/target/sherpa-directml/dist`; `--force` builds again. Needs git and Visual Studio's C++ tools with CMake.
 *
 * Usage: node scripts/build-sherpa-directml.mjs [--force]
 */
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const home = path.join(root, "src-tauri", "target", "sherpa-directml");
const source = path.join(home, "src");
const build = path.join(home, "build");

export const SHERPA_DIRECTML_DIST = path.join(home, "dist");

/** The version of the app's own `sherpa-onnx` crate: their C APIs must match. */
const SHERPA_VERSION = "v2.0.3";

const PACKAGES = [
  {
    file: "onnxruntime-win-x64-directml.cmake",
    old: { version: "1.14.1", hash: "c8ae7623385b19cd5de968d0df5383e13b97d1b3a6771c9177eac15b56013a5a" },
    new: { version: "1.24.4", hash: "57e9f11b73437bef7a309496135d4c1f96b1a8e9ddba60013fa27bfc1d788681" },
  },
  {
    file: "onnxruntime-win-x64-directml.cmake",
    old: { version: "1.15.0", hash: "10d175f8e97447712b3680e3ac020bbb8eafdf651332b48f09ffee2eec801c23" },
    new: { version: "1.15.4", hash: "4e7cb7ddce8cf837a7a75dc029209b520ca0101470fcdf275c1f49736a3615b9" },
  },
];

const ADAPTER_LINE = "      int32_t device_id = 0;\n      OrtStatus *status =\n          OrtSessionOptionsAppendExecutionProvider_DML(";
const CHOSEN_ADAPTER = "      int32_t device_id = 0;\n"
  + '      if (const char *chosen = std::getenv("SHERPA_ONNX_DML_DEVICE_ID")) {\n'
  + "        device_id = std::atoi(chosen);\n"
  + "      }\n"
  + "      OrtStatus *status =\n          OrtSessionOptionsAppendExecutionProvider_DML(";

/** The build is skipped while these exist. */
const BUILT = ["lib/sherpa-onnx-c-api.lib", "lib/onnxruntime.lib", "lib/sherpa-onnx-c-api.dll", "lib/onnxruntime.dll", "lib/DirectML.dll"];

export const SHERPA_DIRECTML_DLLS = ["sherpa-onnx-c-api.dll", "onnxruntime.dll", "DirectML.dll"];

function fail(message)
{
  console.error(`sherpa-directml: ${message}`);
  process.exit(1);
}

function run(program, args, options = {})
{
  const ran = spawnSync(program, args, { stdio: "inherit", ...options });

  if (ran.status !== 0) {
    fail(`${path.basename(program)} ${args.slice(0, 2).join(" ")} failed`);
  }
}

function visualStudio()
{
  const vswhere = path.join(process.env["ProgramFiles(x86)"] ?? "C:\\Program Files (x86)", "Microsoft Visual Studio", "Installer", "vswhere.exe");

  if (!fs.existsSync(vswhere)) {
    return null;
  }

  const found = spawnSync(vswhere, ["-latest", "-products", "*", "-requires", "Microsoft.VisualStudio.Component.VC.Tools.x86.x64", "-property", "installationPath"], { encoding: "utf8" });
  const installation = found.stdout.trim();

  return installation === "" ? null : installation;
}

function cmake(installation)
{
  const onPath = spawnSync("cmake", ["--version"], { stdio: "ignore" });

  if (onPath.status === 0) {
    return "cmake";
  }

  const bundled = path.join(installation, "Common7", "IDE", "CommonExtensions", "Microsoft", "CMake", "CMake", "bin", "cmake.exe");

  return fs.existsSync(bundled) ? bundled : null;
}

function prepareSources()
{
  if (!fs.existsSync(path.join(source, "CMakeLists.txt"))) {
    fs.rmSync(source, { recursive: true, force: true });
    run("git", ["clone", "--depth", "1", "--branch", SHERPA_VERSION, "https://github.com/k2-fsa/sherpa-onnx.git", source]);
  }

  const session = path.join(source, "sherpa-onnx", "csrc", "session.cc");
  let code = fs.readFileSync(session, "utf8").replaceAll("\r\n", "\n");

  if (!code.includes("SHERPA_ONNX_DML_DEVICE_ID")) {
    if (!code.includes(ADAPTER_LINE)) {
      fail("sherpa-onnx's DirectML session is not where it was; look at session.cc again");
    }

    code = code.replace(ADAPTER_LINE, CHOSEN_ADAPTER);
    code = code.includes("#include <cstdlib>") ? code : code.replace("#include <string>", "#include <cstdlib>\n#include <string>");
    fs.writeFileSync(session, code);
  }

  for (const change of PACKAGES) {
    const file = path.join(source, "cmake", change.file);
    const text = fs.readFileSync(file, "utf8");

    if (text.includes(change.old.hash)) {
      fs.writeFileSync(file, text.replaceAll(change.old.version, change.new.version).replace(change.old.hash, change.new.hash));
    } else if (!text.includes(change.new.hash)) {
      fail(`${change.file} pins neither ${change.old.version} nor ${change.new.version}`);
    }
  }
}

export function buildSherpaDirectml({ force = false } = {})
{
  if (process.platform !== "win32") {
    fail("DirectML is Windows only");
  }

  if (!force && BUILT.every((file) => fs.existsSync(path.join(SHERPA_DIRECTML_DIST, file)))) {
    return SHERPA_DIRECTML_DIST;
  }

  const installation = visualStudio();

  if (installation === null) {
    fail("the MSVC build tools were not found (Visual Studio Build Tools with the C++ workload)");
  }

  const program = cmake(installation);

  if (program === null) {
    fail('CMake was not found: install it, or Visual Studio\'s "C++ CMake tools for Windows"');
  }

  prepareSources();
  run(program, [
    "-S",
    source,
    "-B",
    build,
    "-G",
    "Visual Studio 17 2022",
    "-A",
    "x64",
    `-DCMAKE_INSTALL_PREFIX=${SHERPA_DIRECTML_DIST}`,
    "-DCMAKE_BUILD_TYPE=Release",
    "-DBUILD_SHARED_LIBS=ON",
    "-DSHERPA_ONNX_ENABLE_DIRECTML=ON",
    "-DSHERPA_ONNX_ENABLE_C_API=ON",
    "-DSHERPA_ONNX_ENABLE_PORTAUDIO=OFF",
    "-DSHERPA_ONNX_ENABLE_WEBSOCKET=OFF",
    "-DSHERPA_ONNX_ENABLE_BINARY=OFF",
    "-DSHERPA_ONNX_BUILD_C_API_EXAMPLES=OFF",
    "-DSHERPA_ONNX_ENABLE_TESTS=OFF",
    "-DSHERPA_ONNX_ENABLE_PYTHON=OFF",
  ]);
  run(program, ["--build", build, "--config", "Release", "--target", "install", "--parallel"]);

  const missing = BUILT.filter((file) => !fs.existsSync(path.join(SHERPA_DIRECTML_DIST, file)));

  if (missing.length > 0) {
    fail(`the build left out ${missing.join(", ")}`);
  }

  return SHERPA_DIRECTML_DIST;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  console.log(`sherpa-directml: built in ${buildSherpaDirectml({ force: process.argv.includes("--force") })}`);
}
