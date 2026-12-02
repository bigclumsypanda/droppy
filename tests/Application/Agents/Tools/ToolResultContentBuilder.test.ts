import { describe, expect, it } from "vitest";

import { ToolResultContentBuilder } from "@/Application/Agents/Tools/ToolResultContentBuilder";

describe("ToolResultContentBuilder", () => {
  it("sends a result's image, then its images in order, as image blocks and keeps their bytes out of the text", () => {
    const content = ToolResultContentBuilder.build({
      ok: true,
      summary: "Scene 1.2",
      data: {
        markdown: "<!-- b_1 --> Rain.",
        image: { mediaType: "image/png", dataBase64: "AAA" },
        images: [{ mediaType: "image/png", dataBase64: "BBB" }, { broken: true }, { mediaType: "image/jpeg", dataBase64: "CCC" }],
      },
    });

    expect(content.map((block) => block.type === "image" ? block.data : "text")).toEqual(["text", "AAA", "BBB", "CCC"]);
    expect(content[0]).toMatchObject({ type: "text" });
    expect(JSON.stringify(content[0])).not.toMatch(/AAA|BBB|CCC|images/);
  });
});
