import { describe, expect, it } from "vitest";

import { ToolIoSanitizer } from "@/Application/Agents/Tools/ToolIoSanitizer";

describe("ToolIoSanitizer image previews", () => {
  it("keeps a bounded read_project_file PNG for the visual chat transcript", () => {
    expect(ToolIoSanitizer.imagePreviewFromToolData("read_project_file", {
      name: "hero.png",
      image: { mediaType: "image/png", dataBase64: "iVBORw0KGgo=", width: 320, height: 180 },
    })).toEqual({
      mediaType: "image/png",
      dataBase64: "iVBORw0KGgo=",
      width: 320,
      height: 180,
      layerId: "hero.png",
    });
  });

  it("rejects previews from other tools and malformed image payloads", () => {
    const data = {
      name: "hero.png",
      image: { mediaType: "image/png", dataBase64: "not a data url!", width: 320, height: 180 },
    };

    expect(ToolIoSanitizer.imagePreviewFromToolData("list_project_files", data)).toBeUndefined();
    expect(ToolIoSanitizer.imagePreviewFromToolData("read_project_file", data)).toBeUndefined();
  });

  it("reports the fitted logical size in the preview", () => {
    expect(ToolIoSanitizer.imagePreviewFromToolData("read_project_file", {
      name: "hero.png",
      requestedDimensions: { width: 512, height: 240 },
      image: { mediaType: "image/png", dataBase64: "iVBORw0KGgo=", width: 768, height: 480 },
    })).toMatchObject({ width: 512, height: 240, layerId: "hero.png" });
  });

  it("falls back to the image size without reported logical dimensions", () => {
    expect(ToolIoSanitizer.imagePreviewFromToolData("read_project_file", {
      name: "hero.png",
      requestedDimensions: { width: 0, height: -5 },
      image: { mediaType: "image/png", dataBase64: "iVBORw0KGgo=", width: 320, height: 180 },
    })).toMatchObject({ width: 320, height: 180 });
  });
});

describe("ToolIoSanitizer picture previews", () => {
  // A 1×1 PNG: pictures read or magnified report no image size, so the preview measures it.
  const PIXEL = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=";

  it("shows a magnified picture with where the magnifier looked", () => {
    const magnified = { name: "storefront.png", region: { x: 1430, y: 700, width: 140, height: 115 }, zoom: 7.31, image: { mediaType: "image/png", dataBase64: PIXEL } };

    expect(ToolIoSanitizer.imagePreviewFromToolData("read_project_file", magnified)).toMatchObject({ width: 1, height: 1, layerId: "storefront.png @ 1430, 700, 140×115 ×7.31" });
  });
});

describe("ToolIoSanitizer compact payloads", () => {
  it("omits sensitive fields and their names from transcript output", () => {
    expect(ToolIoSanitizer.compactToolPayload({
      name: "Cat style",
      image: { mediaType: "image/png", dataBase64: "iVBORw0KGgo=" },
      authorization: "Bearer secret",
    })).toBe('{"name":"Cat style","image":{"mediaType":"image/png"}}');
  });
});
