import { describe, expect, it } from "vitest";

import { WORKSPACE_FILE_LIMITS } from "@/Domain/Project/Config/WorkspaceFileConfig";
import { WorkspaceFileEdits } from "@/Domain/Project/Models/WorkspaceFileEdits";
import { WorkspaceFileError } from "@/Domain/Project/Models/WorkspaceFileError";
import { WorkspaceFiles } from "@/Domain/Project/Models/WorkspaceFiles";
import { projectFile } from "@test/ProjectFileFixtures";

const NOW = "2026-10-16T12:00:00.000Z";

function stored(name: string, hash: string, mediaType = "image/png", sizeBytes = 10): { name: string; mediaType: string; sizeBytes: number; sha256: string }
{
  return { name, mediaType, sizeBytes, sha256: hash.repeat(64) };
}

describe("WorkspaceFileEdits", () => {
  it("adds files under free names and points a content the project holds at the file already there", () => {
    const first = WorkspaceFileEdits.add(projectFile(), [stored("cover.png", "a"), stored("cover.png", "b"), stored("logo", "c", "image/svg+xml")], NOW);
    const again = WorkspaceFileEdits.add(first.project, [stored("other name.png", "a")], NOW);

    expect(first.files.map((file) => [file.id, file.name])).toEqual([["faaaaaaaaaaaa", "cover.png"], ["fbbbbbbbbbbbb", "cover (2).png"], ["fcccccccccccc", "logo.svg"]]);
    expect(again.project).toEqual(first.project);
    expect(again.files[0]).toBe(first.files[0]);
    expect(WorkspaceFiles.resolve(first.project, "LOGO.SVG")?.id).toBe("fcccccccccccc");
    expect(WorkspaceFiles.isVector(first.files[2] ?? stored("x", "0"))).toBe(true);
  });

  it("names a file by its content, lengthening the id only while another file starts the same way", () => {
    const sha = (tail: string): string => `${"1".repeat(12)}${tail.repeat(52)}`;
    const picture = (name: string, tail: string): { name: string; mediaType: string; sizeBytes: number; sha256: string } => ({ name, mediaType: "image/png", sizeBytes: 1, sha256: sha(tail) });
    const first = WorkspaceFileEdits.add(projectFile(), [picture("a.png", "a")], NOW);
    const second = WorkspaceFileEdits.add(first.project, [picture("b.png", "b")], NOW);
    const readded = WorkspaceFileEdits.add(WorkspaceFileEdits.remove(first.project, ["f111111111111"]), [picture("again.png", "a")], NOW);

    expect(first.files[0]?.id).toBe("f111111111111");
    expect(second.files[0]?.id).toBe("f111111111111b");
    expect(readded.files[0]?.id).toBe("f111111111111");
  });

  it("keeps a copy's name within the limit when the original already fills it", () => {
    const name = `${"a".repeat(WORKSPACE_FILE_LIMITS.maxNameLength - 4)}.png`;
    const added = WorkspaceFileEdits.add(projectFile(), [stored(name, "a"), stored(name, "b"), stored(name, "c")], NOW);
    const names = added.files.map((file) => file.name);

    expect(names.map((entry) => [...entry].length)).toEqual([128, 128, 128]);
    expect(names.slice(1).map((entry) => entry.slice(-8))).toEqual([" (2).png", " (3).png"]);
  });

  it("refuses more files or bytes than a project holds", () => {
    const many = Array.from({ length: WORKSPACE_FILE_LIMITS.maxFiles + 1 }, (_, index) => ({ ...stored(`picture ${index}.png`, "0"), sha256: index.toString(16).padStart(64, "0") }));
    const huge = stored("huge.png", "d", "image/png", WORKSPACE_FILE_LIMITS.maxFileBytes + 1);

    expect(() => WorkspaceFileEdits.add(projectFile(), many, NOW)).toThrow(WorkspaceFileError);
    expect(() => WorkspaceFileEdits.add(projectFile(), [huge], NOW)).toThrow(WorkspaceFileError);
  });

  it("renames within the file's type and keeps its extension when the new name leaves it out", () => {
    const project = WorkspaceFileEdits.add(projectFile(), [stored("cover.png", "a"), stored("logo.png", "b")], NOW).project;

    const cover = "faaaaaaaaaaaa";

    expect(WorkspaceFileEdits.rename(project, cover, "  hero art ").files[0]?.name).toBe("hero art.png");
    expect(WorkspaceFileEdits.rename(project, cover, "Hero.PNG").files[0]?.name).toBe("Hero.PNG");
    expect(() => WorkspaceFileEdits.rename(project, cover, "logo")).toThrow("Another file is called logo.png.");
    expect(() => WorkspaceFileEdits.rename(project, cover, "cover.svg")).toThrow(WorkspaceFileError);
    expect(() => WorkspaceFileEdits.rename(project, cover, "../cover")).toThrow(WorkspaceFileError);
    expect(WorkspaceFileEdits.remove(project, [cover]).files.map((file) => file.id)).toEqual(["fbbbbbbbbbbbb"]);
  });
});
