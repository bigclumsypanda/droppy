#!/usr/bin/env node
/**
 * On GNOME/Wayland the dock icon comes from the `.desktop` entry, not the window icon; a dev build has none until this
 * runs.
 */
import { execFileSync } from "node:child_process";
import { copyFileSync, mkdirSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");

if (process.platform !== "linux") {
  console.log("[droppy] the development desktop entry is only needed on Linux; nothing to do.");
  process.exit(0);
}

const applicationsDir = join(homedir(), ".local", "share", "applications");
const iconsRoot = join(homedir(), ".local", "share", "icons", "hicolor");
const devBinary = join(repoRoot, "src-tauri", "target", "debug", "droppy");

const ICON_SIZES = [
  { source: "32x32.png", size: "32x32" },
  { source: "64x64.png", size: "64x64" },
  { source: "128x128.png", size: "128x128" },
  { source: "128x128@2x.png", size: "256x256" },
];

for (const { source, size } of ICON_SIZES) {
  const targetDir = join(iconsRoot, size, "apps");
  mkdirSync(targetDir, { recursive: true });
  copyFileSync(join(repoRoot, "src-tauri", "icons", source), join(targetDir, "droppy.png"));
}

// A distinct name keeps this entry apart from an installed release package,
// which registers its own "Droppy": the dev binary loads the Vite server, so
// launching it by mistake shows "Could not connect to localhost".
const desktopEntry = [
  "[Desktop Entry]",
  "Type=Application",
  "Name=Droppy (Dev)",
  "Comment=Droppy — a local, voice-first desktop assistant (development build)",
  `Exec=${devBinary}`,
  "Icon=droppy",
  "Terminal=false",
  "StartupWMClass=droppy",
  "Categories=Office;",
  "",
].join("\n");

mkdirSync(applicationsDir, { recursive: true });
writeFileSync(join(applicationsDir, "droppy-dev.desktop"), desktopEntry);

for (
  const [command, args] of [
    ["update-desktop-database", [applicationsDir]],
    ["gtk-update-icon-cache", ["--force", "--ignore-theme-index", iconsRoot]],
  ]
) {
  try {
    execFileSync(command, args, { stdio: "ignore" });
  } catch {
    // Cache refresh is best-effort; the entries still resolve without it.
  }
}

console.log(`[droppy] installed the development desktop entry for ${devBinary}`);
