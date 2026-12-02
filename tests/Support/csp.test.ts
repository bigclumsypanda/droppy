/**
 * The webview renders untrusted SVG in a privileged app, so the CSP must stay exact. The production build runs once,
 * in `mcp-boundary.test.ts`.
 */

import { spawnSync } from "node:child_process";
import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const TAURI_CONF = join(process.cwd(), "src-tauri", "tauri.conf.json");

const config = JSON.parse(readFileSync(TAURI_CONF, "utf8")) as {
  app?: { security?: { csp?: Record<string, string[]>; devCsp?: Record<string, string[]> } };
};

const csp = config.app?.security?.csp ?? {};
const devCsp = config.app?.security?.devCsp ?? {};

const EXPECTED_PRODUCTION_CSP = {
  "default-src": ["'self'"],
  // WebAssembly compilation only, for yoga (react-pdf's layout engine, WASM-only): no JavaScript eval.
  "script-src": ["'self'", "'wasm-unsafe-eval'"],
  "style-src": ["'self'"],
  "img-src": ["'self'", "data:", "blob:"],
  // Audio and video the agent shows (a file of the chat's folder, or a link downloaded natively) play from object URLs only.
  "media-src": ["'self'", "blob:"],
  "font-src": ["'self'", "data:"],
  "connect-src": ["'self'", "ipc:", "http://ipc.localhost"],
  "object-src": ["'none'"],
  "base-uri": ["'none'"],
  "frame-src": ["droppyframe:", "http://droppyframe.localhost"],
  "frame-ancestors": ["'none'"],
  "form-action": ["'none'"],
} as const;

// The vite JS entry runs through Node: since Node 18.20.2/20.12.2/22 a `.cmd` shim cannot be spawned without a shell
// (CVE-2024-27980), which fails with EINVAL on Windows.
const VITE_CLI = join(process.cwd(), "node_modules", "vite", "bin", "vite.js");

function runFrontendBuild(env: NodeJS.ProcessEnv, outDir: string)
{
  // Not `pnpm exec`: the gate must not depend on package-manager state.
  return spawnSync(process.execPath, [VITE_CLI, "build", "--outDir", outDir], {
    cwd: process.cwd(),
    env,
    encoding: "utf8",
  });
}

describe("production Content Security Policy", () => {
  it("matches the exact production directive set", () => {
    expect(config.app?.security?.csp).toBeDefined();
    expect(csp).toEqual(EXPECTED_PRODUCTION_CSP);
  });

  it("contains no unsafe script or style execution tokens", () => {
    for (const directive of ["script-src", "style-src"] as const) {
      for (const token of ["'unsafe-inline'", "'unsafe-eval'"]) {
        expect(csp[directive]?.includes(token), `${directive} must not contain ${token}`).toBe(false);
      }
    }
  });

  it("allows WebAssembly compilation in the release and dev script-src, and no other script source", () => {
    for (const policy of [csp, devCsp]) {
      expect(policy["script-src"]).toEqual(["'self'", "'wasm-unsafe-eval'"]);
    }
  });

  it("forbids remote and wildcard image/font sources", () => {
    for (const directive of ["img-src", "font-src"] as const) {
      for (const entry of csp[directive] ?? []) {
        expect(entry).not.toContain("*");
        expect(entry).not.toMatch(/^https?:/);
      }
    }
  });

  it("locks down objects, base URIs, framing and forms", () => {
    expect(csp["object-src"]).toEqual(["'none'"]);
    expect(csp["base-uri"]).toEqual(["'none'"]);
    // Only the whiteboard's own frame scheme (`show_html`, served with its own policy by `whiteboard.rs`) may be framed.
    expect(csp["frame-src"]).toEqual(["droppyframe:", "http://droppyframe.localhost"]);
    expect(csp["frame-ancestors"]).toEqual(["'none'"]);
    expect(csp["form-action"]).toEqual(["'none'"]);
  });

  it("connects only to Tauri IPC, never to remote provider origins", () => {
    const connectSrc = csp["connect-src"] ?? [];
    expect(connectSrc).toContain("ipc:");
    expect(connectSrc).toContain("http://ipc.localhost");

    for (const entry of connectSrc) {
      const isIpcOnly = entry === "'self'" || entry === "ipc:" || entry === "http://ipc.localhost";
      expect(isIpcOnly, `connect-src must not contain remote origin '${entry}'; provider traffic is a separate domain`).toBe(true);
    }
  });

  it("rejects a secret-looking env variable before emitting any artifact", () => {
    const outDir = mkdtempSync(join(tmpdir(), "droppy-secret-build-"));

    try {
      const result = runFrontendBuild({
        ...process.env,
        VITE_OPENAI_API_KEY: "sentinel-secret-that-must-never-be-bundled",
      }, outDir);

      expect(result.error).toBeUndefined();
      expect(result.status).not.toBe(0);
      expect(`${result.stdout}\n${result.stderr}`).toContain("VITE_OPENAI_API_KEY");
      expect(readdirSync(outDir)).toHaveLength(0);
    } finally {
      rmSync(outDir, { recursive: true, force: true });
    }
  });
});

describe("development CSP", () => {
  it("permits only the local Vite server and its HMR websockets", () => {
    const allowed = new Set(devCsp["connect-src"] ?? []);

    for (const entry of allowed) {
      const isLocalDev = entry === "'self'"
        || entry === "ipc:"
        || entry === "http://ipc.localhost"
        || entry.startsWith("http://localhost:142")
        || entry.startsWith("ws://localhost:142");

      expect(isLocalDev, `devCsp connect-src must not contain '${entry}'`).toBe(true);
    }
  });
});
