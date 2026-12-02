import { describe, expect, it } from "vitest";

import { McpResultFileLibrary } from "@/Application/Mcp/Models/McpResultFileLibrary";
import { openFileLibrary } from "@test/ProjectFileFixtures";

const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13]);

describe("McpResultFileLibrary", () => {
  it("keeps a picture of another format as a PNG and reports one that cannot be decoded", async () => {
    const { service } = await openFileLibrary("Results");
    const library = new McpResultFileLibrary(service, service.currentProjectId(), { toPng: (bytes) => bytes[0] === 1 ? Promise.resolve(PNG) : Promise.reject(new Error("undecodable")) });

    const kept = await library.keep([{ name: "night.avif", bytes: new Uint8Array([1]) }, { name: "noise.bmp", bytes: new Uint8Array([2]) }]);

    expect(kept.files.map((file) => [file.name, file.mediaType])).toEqual([["night.png", "image/png"]]);
    expect(kept.problems).toEqual(["noise.bmp: a picture Droppy cannot read"]);
  });
});
