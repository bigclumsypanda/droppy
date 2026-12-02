// @vitest-environment jsdom
import { describe, expect, it } from "vitest";

import type { ChatAttachmentEntry } from "@/Application/Agents/Interfaces/ChatAttachmentEntry";
import type { DroppyBoundTool } from "@/Application/Agents/Interfaces/DroppyBoundTool";
import { ChatAttachmentToolFactory } from "@/Application/Agents/Tools/ChatAttachmentToolFactory";
import type { DroppyToolOutcome } from "@/Application/Agents/Types/DroppyToolOutcome";
import type { ChatAttachmentRef } from "@/Application/Chat/Interfaces/ChatAttachmentRef";
import type { ChatAttachmentSourceRecord } from "@/Application/Persistence/Interfaces/ChatAttachmentSourceRecord";
import { PlanningPictureMagnifier } from "@test/Fakes/PlanningPictureMagnifier";

// A 1×1 transparent PNG.
const PIXEL = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=";

function ref(id: string, overrides: Partial<ChatAttachmentRef> = {}): ChatAttachmentRef
{
  return {
    id,
    name: `${id}.png`,
    mediaType: "image/png",
    sizeBytes: 100,
    width: 320,
    height: 180,
    thumbnailDataUrl: `data:image/png;base64,${PIXEL}`,
    modelDataUrl: `data:image/png;base64,${PIXEL}`,
    status: "ready",
    errorCode: null,
    ...overrides,
  };
}

function tools(entries: readonly ChatAttachmentEntry[], sources: Readonly<Record<string, ChatAttachmentSourceRecord>>, magnifier = new PlanningPictureMagnifier()): ReadonlyMap<string, DroppyBoundTool>
{
  const bound = ChatAttachmentToolFactory.create({
    attachments: () => entries,
    loadSource: (attachmentId) => Promise.resolve(sources[attachmentId] ?? null),
    magnifier,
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

const RASTER: ChatAttachmentSourceRecord = { attachmentId: "photo", kind: "raster", mediaType: "image/png", width: 320, height: 180, data: PIXEL };

describe("chat attachment tools", () => {
  it("lists every attachment of the chat with its id", async () => {
    const map = tools([{ ref: ref("old"), current: false }, { ref: ref("brief", { mediaType: "text/plain", documentText: "notes" }), current: true }], {});
    const outcome = await call(map, "list_chat_attachments", {});

    expect(outcome.ok && outcome.data).toMatchObject({
      attachments: [
        { attachmentId: "old", kind: "image", message: "an earlier message" },
        { attachmentId: "brief", kind: "document", message: "this message" },
      ],
    });
  });

  it("shows an earlier picture again as an image block", async () => {
    const outcome = await call(tools([{ ref: ref("old"), current: false }], {}), "view_chat_attachment", { attachmentId: "old" });

    expect(outcome.ok && outcome.data).toMatchObject({ attachmentId: "old", image: { mediaType: "image/png", dataBase64: PIXEL } });
  });

  it("magnifies a region from the placeable copy, in the size the attachment was reported at", async () => {
    const magnifier = new PlanningPictureMagnifier({ width: 640, height: 360 });
    const map = tools([{ ref: ref("old"), current: false }], { old: RASTER }, magnifier);
    const outcome = await call(map, "view_chat_attachment", { attachmentId: "old", region: { x: 100, y: 50, width: 20, height: 10 } });

    expect(magnifier.calls[0]).toMatchObject({ source: { kind: "raster" }, request: { space: { width: 320, height: 180 } } });
    expect(outcome.ok && outcome.data).toMatchObject({ region: { x: 100, y: 50, width: 20, height: 10 }, shown: { width: 1024, height: 512 }, zoom: 51.2 });

    expect(await call(tools([{ ref: ref("old"), current: false }], {}), "view_chat_attachment", { attachmentId: "old", region: { x: 0, y: 0, width: 5, height: 5 } })).toMatchObject({
      ok: false,
    });
  });
});
