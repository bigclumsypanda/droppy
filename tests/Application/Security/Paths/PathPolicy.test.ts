import { mkdtempSync, realpathSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";

import { SecurityError } from "@/Application/Errors/SecurityError";
import type { PathScope } from "@/Application/Security/Interfaces/PathScope";
import { PathPolicy } from "@/Application/Security/Paths/PathPolicy";

let tempDirs: string[] = [];

function tempDir(tag: string): string
{
  const dir = mkdtempSync(join(tmpdir(), `droppy-policy-${tag}-`));
  tempDirs.push(dir);

  return dir;
}

afterEach(() => {
  for (const dir of tempDirs) {
    rmSync(dir, { recursive: true, force: true });
  }

  tempDirs = [];
});

/** A junction on Windows needs no privilege (a file symlink needs Developer Mode or an administrator). */
function linkDirectory(target: string, path: string): void
{
  symlinkSync(target, path, "junction");
}

function projectRoot(root: string): PathScope
{
  return { kind: "projectRoot", root };
}

function userSelectedFile(root: string): PathScope
{
  return { kind: "userSelectedFile", root };
}

function expectPathDenied(fn: () => unknown, candidate: string): SecurityError
{
  try {
    fn();
  } catch (error) {
    expect(error).toBeInstanceOf(SecurityError);
    const security = error as SecurityError;
    expect(security.code).toBe("path.outside_scope");
    expect(security.detail).toBe(candidate);

    return security;
  }

  throw new Error(`expected path.outside_scope for '${candidate}', but it was authorized`);
}

describe("normalizeAbsolute", () => {
  it("normalizes separators and dots", () => {
    expect(PathPolicy.normalizeAbsolute("/a//b/./c")).toBe("/a/b/c");
    expect(PathPolicy.normalizeAbsolute("C:\\a\\b")).toBe("C:/a/b");
  });

  it("rejects parent traversal", () => {
    expect(() => PathPolicy.normalizeAbsolute("/a/../b")).toThrow(SecurityError);
  });

  it("rejects NUL bytes", () => {
    expect(() => PathPolicy.normalizeAbsolute("/a\0b")).toThrow(SecurityError);
  });

  it("rejects relative paths", () => {
    expect(() => PathPolicy.normalizeAbsolute("relative/path")).toThrow(SecurityError);
  });

  it("rejects an unqualified leading backslash on every platform", () => {
    expect(() => PathPolicy.normalizeAbsolute("\\windows-rooted-but-drive-relative")).toThrow(SecurityError);
    expect(() => PathPolicy.authorizeAppDataRelativePath("C:relative", "/app-data", "appdata.read")).toThrow(SecurityError);
  });

  it("keeps drive and UNC roots distinct from POSIX roots", () => {
    expect(PathPolicy.normalizeAbsolute("C:\\Users\\Droppy")).toBe("C:/Users/Droppy");
    expect(PathPolicy.normalizeAbsolute("\\\\server\\share\\asset.svg")).toBe("//server/share/asset.svg");
    expect(PathPolicy.isWithinRoot("//server/share/asset.svg", "/server")).toBe(false);
    expect(PathPolicy.isWithinRoot("c:\\Project\\asset.svg", "C:\\project")).toBe(true);
  });
});

describe("isWithinRoot", () => {
  it("respects segment boundaries (no prefix confusion)", () => {
    expect(PathPolicy.isWithinRoot("/project/doc.svg", "/project")).toBe(true);
    expect(PathPolicy.isWithinRoot("/project/sub/doc.svg", "/project")).toBe(true);
    expect(PathPolicy.isWithinRoot("/project-evil/doc.svg", "/project")).toBe(false);
    expect(PathPolicy.isWithinRoot("/projector/doc.svg", "/project")).toBe(false);
    expect(PathPolicy.isWithinRoot("/project", "/project/sub")).toBe(false);
  });
});

describe("authorizePath (application-layer path policy)", () => {
  it("authorizes a file inside a known project root", () => {
    const root = tempDir("root");
    const resolved = PathPolicy.authorizePath(join(root, "icon.svg"), [projectRoot(root)], "document.read");
    expect(resolved).toBe(PathPolicy.normalizeAbsolute(join(root, "icon.svg")));
  });

  it("rejects an arbitrary absolute path outside every scope", () => {
    const root = tempDir("root");
    const candidate = "/etc/passwd";
    expectPathDenied(() => PathPolicy.authorizePath(candidate, [projectRoot(root)], "document.read"), candidate);
  });

  it("rejects relative paths embedded in document data", () => {
    expectPathDenied(() => PathPolicy.authorizePath("../evil.svg", [projectRoot("/srv")], "document.read"), "../evil.svg");
    expectPathDenied(() => PathPolicy.authorizePath("icon.svg", [projectRoot("/srv")], "document.read"), "icon.svg");
  });

  it("rejects parent traversal from absolute paths", () => {
    const root = tempDir("root");
    const candidate = `${root}/../../etc/passwd`;
    expectPathDenied(() => PathPolicy.authorizePath(candidate, [projectRoot(root)], "document.read"), candidate);
  });

  it("rejects NUL bytes", () => {
    expectPathDenied(() => PathPolicy.authorizePath("/srv/icon\0.svg", [projectRoot("/srv")], "document.read"), "/srv/icon\0.svg");
  });

  it("rejects a symlink escaping the project directory when canonicalized", () => {
    const project = tempDir("project");
    const outside = tempDir("outside");
    writeFileSync(join(outside, "secret.svg"), "top secret");
    linkDirectory(outside, join(project, "innocent"));

    // The native layer canonicalizes before containment; a resolver that
    // mirrors realpath proves the escape is caught by the same logic.
    const candidate = join(project, "innocent", "secret.svg");
    expectPathDenied(() => PathPolicy.authorizePath(candidate, [projectRoot(project)], "document.read", realpathSync), candidate);
  });

  it("still authorizes a real file inside the project after canonicalization", () => {
    const project = tempDir("project-canon");
    const file = join(project, "real.svg");
    writeFileSync(file, "<svg/>");

    const resolved = PathPolicy.authorizePath(file, [projectRoot(project)], "document.read", realpathSync);
    expect(resolved).toBe(PathPolicy.normalizeAbsolute(realpathSync(file)));
  });

  it("only allows the exact file for a userSelectedFile scope", () => {
    const dir = tempDir("picked");
    const picked = join(dir, "picked.svg");
    const sibling = join(dir, "sibling.svg");
    writeFileSync(picked, "a");
    writeFileSync(sibling, "b");

    PathPolicy.authorizePath(picked, [userSelectedFile(picked)], "document.read");

    expectPathDenied(() => PathPolicy.authorizePath(sibling, [userSelectedFile(picked)], "document.read"), sibling);
  });

  it("allows reveal-in-folder only through document scopes", () => {
    const project = tempDir("reveal");
    const document = join(project, "icon.droppy");
    writeFileSync(document, "document");

    expect(PathPolicy.authorizePath(document, [projectRoot(project)], "document.reveal_in_folder")).toBe(PathPolicy.normalizeAbsolute(document));
    expectPathDenied(() => PathPolicy.authorizePath(document, [{ kind: "appData", root: project }], "document.reveal_in_folder"), document);
  });

  it("does not let an appData scope authorize document writes (scope/operation separation)", () => {
    const appData = tempDir("appdata");
    expectPathDenied(() => PathPolicy.authorizePath(join(appData, "x.droppy"), [{ kind: "appData", root: appData }], "document.write"), join(appData, "x.droppy"));
  });

  it("rejects when no scope matches the required operation", () => {
    const root = tempDir("noscope");
    // Reference reads allow project roots; document.writes into an appCache
    // scope are not.
    expectPathDenied(() => PathPolicy.authorizePath(join(root, "ref.png"), [{ kind: "appCache", root: root }], "document.write"), join(root, "ref.png"));
  });
});

describe("authorizeAppDataRelativePath", () => {
  it("resolves relative paths inside the app data root", () => {
    const appData = tempDir("appdata");
    expect(PathPolicy.authorizeAppDataRelativePath("recents/notes.json", appData, "appdata.read")).toBe(PathPolicy.normalizeAbsolute(join(appData, "recents", "notes.json")));
  });

  it("rejects absolute paths", () => {
    const appData = tempDir("appdata");
    expectPathDenied(() => PathPolicy.authorizeAppDataRelativePath("/etc/passwd", appData, "appdata.read"), "/etc/passwd");
  });

  it("rejects parent traversal", () => {
    const appData = tempDir("appdata");
    expectPathDenied(() => PathPolicy.authorizeAppDataRelativePath("a/../../escape.txt", appData, "appdata.write"), "a/../../escape.txt");
  });

  it("rejects NUL bytes and backslash traversal", () => {
    const appData = tempDir("appdata");
    expectPathDenied(() => PathPolicy.authorizeAppDataRelativePath("a\0b", appData, "appdata.read"), "a\0b");
    expectPathDenied(() => PathPolicy.authorizeAppDataRelativePath("..\\escape.txt", appData, "appdata.read"), "..\\escape.txt");
    expectPathDenied(() => PathPolicy.authorizeAppDataRelativePath("\\escape.txt", appData, "appdata.read"), "\\escape.txt");
  });

  it("rejects when the app data root itself is not absolute", () => {
    expect(() => PathPolicy.authorizeAppDataRelativePath("x", "relative-root", "appdata.read")).toThrow(SecurityError);
  });

  it("rejects an app-data symlink that resolves outside the app root", () => {
    const appData = tempDir("appdata-symlink");
    const outside = tempDir("outside-symlink");
    writeFileSync(join(outside, "settings.json"), "secret");
    linkDirectory(outside, join(appData, "config"));

    expectPathDenied(() => PathPolicy.authorizeAppDataRelativePath("config/settings.json", appData, "appdata.read", realpathSync), "config/settings.json");
  });
});
