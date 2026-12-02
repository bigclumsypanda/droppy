import { describe, expect, it } from "vitest";

import { WorkspacePaths } from "@/Application/Workspace/Models/WorkspacePaths";

const site = String.raw`C:\Work\site`;
const home = String.raw`C:\Users\me`;

describe("WorkspacePaths", () => {
  it("puts a relative path in the folder", () => {
    expect(WorkspacePaths.resolve(site, home, "src/a.ts")).toBe(String.raw`C:\Work\site\src\a.ts`);
    expect(WorkspacePaths.resolve("/home/me/site", "/home/me", "./notes.md")).toBe("/home/me/site/notes.md");
  });

  it("keeps absolute paths, steps up for .. and reads ~ as home", () => {
    expect(WorkspacePaths.resolve(site, home, "D:/data/x.csv")).toBe(String.raw`D:\data\x.csv`);
    expect(WorkspacePaths.resolve(site, home, "../other")).toBe(String.raw`C:\Work\other`);
    expect(WorkspacePaths.resolve(site, home, "~/notes.txt")).toBe(String.raw`C:\Users\me\notes.txt`);
  });

  it("gives paths relative to the folder", () => {
    expect(WorkspacePaths.relative(site, String.raw`C:\Work\site\src\a.ts`)).toBe("src/a.ts");
    expect(WorkspacePaths.relative(site, String.raw`D:\x.txt`)).toBe(String.raw`D:\x.txt`);
  });
});
