import { describe, expect, it } from "vitest";

import { openFileLibrary } from "@test/ProjectFileFixtures";

const SVG = new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"/>');
const NOTES = new TextEncoder().encode("# Brief");

describe("WorkspaceFileService", () => {
  it("stages a batch, adds it as one change, refuses what staging refuses and reads the bytes from the file store", async () => {
    const { projectFiles, service } = await openFileLibrary();
    const before = projectFiles.revision;

    const result = await service.add([{ name: "logo.svg", bytes: SVG }, { name: "brief.md", bytes: NOTES }, { name: "virus.exe", bytes: NOTES }]);

    expect(result.added.map((file) => file.name)).toEqual(["logo.svg", "brief.md"]);
    expect(result.rejected).toHaveLength(1);
    expect(projectFiles.revision).toBe(before + 1);
    const logo = service.list().find((file) => file.name === "logo.svg");

    if (logo === undefined) {
      throw new Error("expected the logo in the project");
    }

    expect(await service.read(logo)).toEqual(SVG);
  });

  it("adds nothing again for content the project holds, renames and removes", async () => {
    const { projectFiles, service } = await openFileLibrary();

    const first = await service.add([{ name: "logo.svg", bytes: SVG }]);
    const id = first.added[0]?.id ?? "";

    const revision = projectFiles.revision;
    const again = await service.add([{ name: "copy.svg", bytes: SVG }]);

    expect(again.added.map((file) => file.id)).toEqual([id]);
    expect(projectFiles.revision).toBe(revision);

    await service.rename(id, "mark");

    expect(service.list().map((file) => file.name)).toEqual(["mark.svg"]);

    await service.remove([id]);

    expect(service.list()).toEqual([]);
  });
});
