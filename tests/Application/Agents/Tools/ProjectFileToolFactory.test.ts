// @vitest-environment jsdom
import { describe, expect, it } from "vitest";

import type { DroppyBoundTool } from "@/Application/Agents/Interfaces/DroppyBoundTool";
import { ProjectFileToolFactory } from "@/Application/Agents/Tools/ProjectFileToolFactory";
import type { DroppyToolOutcome } from "@/Application/Agents/Types/DroppyToolOutcome";
import type { WorkspaceFileReading } from "@/Application/Projects/Files/Types/WorkspaceFileReading";
import type { WorkspaceFile } from "@/Domain/Project/Interfaces/WorkspaceFile";
import { PlanningPictureMagnifier } from "@test/Fakes/PlanningPictureMagnifier";

// A 1×1 transparent PNG.
const PIXEL = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=";

function file(id: string, name: string, mediaType: string): WorkspaceFile
{
  return { id, name, mediaType, sizeBytes: 42, sha256: id.padEnd(64, "0"), addedAt: "2026-10-16T00:00:00Z" };
}

const FILES = [file("f1", "Photo.png", "image/png"), file("f2", "Brief.md", "text/markdown"), file("f3", "Spin.gif", "image/gif")];

function tools(): ReadonlyMap<string, DroppyBoundTool>
{
  const read = (entry: WorkspaceFile, part: number): Promise<WorkspaceFileReading> => {
    if (entry.mediaType === "text/markdown") {
      return Promise.resolve({ kind: "document", text: `# Brief part ${part}`, part, parts: 2 });
    }

    return Promise.resolve({ kind: "image", mediaType: "image/png", dataBase64: PIXEL, width: 1, height: 1 });
  };

  const magnifier = new PlanningPictureMagnifier();

  const bound = ProjectFileToolFactory.create({
    files: () => FILES,
    reader: { read, magnify: (entry, request) => magnifier.magnify({ kind: "raster", bytes: new Uint8Array([1]), mediaType: entry.mediaType }, request) },
    magnifier,
    readBytes: () => Promise.resolve(new Uint8Array([1])),
    placeable: { preparePlaceable: () => Promise.resolve({ kind: "raster", mediaType: "image/png", width: 320, height: 180, data: PIXEL }) },
    stageBytes: () => Promise.reject(new Error("not staged in this test")),
    fetchPicture: () => Promise.reject(new Error("not downloaded in this test")),
    saveImageFromUrl: (url, name) =>
      url.startsWith("https://cdn.example.com/") ? Promise.resolve({ ...FILES[0]!, name: name ?? "fox.png" }) : Promise.reject(new Error(`${url} answered 404 Not Found`)),
  });

  return new Map(bound.map((tool) => [tool.name, tool]));
}

async function call(map: ReadonlyMap<string, DroppyBoundTool>, name: string, input: Record<string, unknown>): Promise<DroppyToolOutcome>
{
  const tool = map.get(name);

  if (tool === undefined) {
    throw new Error(`missing tool ${name}`);
  }

  return tool.handle(input, { contextKey: "chat", isCurrent: () => true });
}

describe("project file tools", () => {
  it("lists the library by kind and page, and reads a picture as an image and a document by parts", async () => {
    const map = tools();

    expect(await call(map, "list_project_files", { kind: "image", limit: 1 })).toMatchObject({
      ok: true,
      data: { total: 2, files: [{ id: "f1", name: "Photo.png", kind: "image" }], nextOffset: 1 },
    });

    expect(await call(map, "read_project_file", { file: "photo.PNG" })).toMatchObject({ ok: true, data: { id: "f1", image: { mediaType: "image/png", dataBase64: PIXEL } } });

    expect(await call(map, "read_project_file", { file: "f1", region: { x: 990, y: 0, width: 40, height: 20 } })).toMatchObject({
      ok: true,
      data: { id: "f1", region: { x: 990, y: 0, width: 10, height: 20 }, shown: { width: 320, height: 640 }, zoom: 32, colors: [{ hex: "#3366CC" }] },
    });

    expect(await call(map, "read_project_file", { file: "f1", grid: true, pick: [{ x: 10, y: 10 }, { x: 5000, y: 0 }] })).toMatchObject({
      ok: true,
      data: { region: { x: 0, y: 0, width: 1000, height: 800 }, picked: [{ x: 10, y: 10, hex: "#3366CC" }, { x: 5000, y: 0, hex: null }], grid: { step: 10 } },
    });

    expect(await call(map, "read_project_file", { file: "f2", part: 2 })).toMatchObject({ ok: true, data: { part: 2, parts: 2, text: "# Brief part 2" } });
    expect(await call(map, "read_project_file", { file: "Photo.jpg" })).toMatchObject({ ok: false, error: expect.stringContaining("Photo.png (f1)") as unknown });
  });

  it("saves the picture a link points to as a project file and reports a failed link", async () => {
    const map = tools();

    expect(await call(map, "save_image_from_url", { url: "https://cdn.example.com/out/fox.png", name: "Fox.png" })).toMatchObject({ ok: true, data: { file: { id: "f1", name: "Fox.png" } } });
    expect(await call(map, "save_image_from_url", { url: "https://elsewhere.example.com/gone.png" })).toMatchObject({ ok: false, error: expect.stringContaining("404") as unknown });
  });
});
