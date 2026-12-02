import { describe, expect, it } from "vitest";

import { ScopedChatSessionCodec } from "@/Application/Chat/Persistence/ScopedChatSessionCodec";
import type { ChatSessionRecord } from "@/Application/Persistence/Interfaces/ChatSessionRecord";

function record(overrides: Partial<ChatSessionRecord> = {}): ChatSessionRecord
{
  return {
    id: "chat-1",
    title: JSON.stringify({ title: "Pack chat", renamed: false, profileId: null, modelId: null, reasoningEffort: null }),
    createdAt: "2026-09-16T00:00:00Z",
    updatedAt: "2026-09-16T00:00:00Z",
    projectId: "project-1",
    archivedScope: null,
    companionPresetId: null,
    ...overrides,
  };
}

describe("ScopedChatSessionCodec", () => {
  it("decodes scoped rows with scope from columns", () => {
    const session = ScopedChatSessionCodec.decode(record());

    expect(session?.scope).toEqual({ projectId: "project-1" });
    expect(session?.archivedScope).toBeNull();
  });

  it("skips pre-pack rows without project/pack columns", () => {
    expect(ScopedChatSessionCodec.decode(record({ projectId: null }))).toBeNull();
  });

  it("decodes archived scope envelopes", () => {
    const session = ScopedChatSessionCodec.decode(record({
      archivedScope: JSON.stringify({ packName: "Pack 1", frameName: "Hero", archivedAt: "2026-09-16T00:00:01Z" }),
    }));

    // Rows archived by earlier builds also carry Pack/frame labels; only the time is read.
    expect(session?.archivedScope).toEqual({ archivedAt: "2026-09-16T00:00:01Z" });
  });

  it("keeps whether the title model wrote the title, and leaves it out when it did not", () => {
    const written = ScopedChatSessionCodec.decode(record({ title: JSON.stringify({ title: "Mountain trip", renamed: false, titled: true }) }));

    expect(written?.titled).toBe(true);
    expect(JSON.parse(ScopedChatSessionCodec.encodeMetadata(written!))).toMatchObject({ titled: true });
    expect(ScopedChatSessionCodec.decode(record())?.titled).toBeUndefined();
    expect(JSON.parse(ScopedChatSessionCodec.encodeMetadata(ScopedChatSessionCodec.decode(record())!))).not.toHaveProperty("titled");
  });

  it("reads a row that still carries the reference pin of an earlier version, and leaves the pin behind", () => {
    const earlier = JSON.stringify({ title: "Pack chat", renamed: false, profileId: "profile-1", modelId: "model-1", reasoningEffort: null, referencesPinned: true });
    const session = ScopedChatSessionCodec.decode(record({ title: earlier }));

    expect(session).toMatchObject({ title: "Pack chat", profileId: "profile-1", modelId: "model-1" });
    expect(session).not.toHaveProperty("referencesPinned");
    expect(ScopedChatSessionCodec.encodeMetadata(session!)).not.toContain("referencesPinned");
  });
});
