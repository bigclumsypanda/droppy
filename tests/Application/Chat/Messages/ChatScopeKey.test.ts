import { describe, expect, it } from "vitest";

import { ChatScopeKey } from "@/Application/Chat/Messages/ChatScopeKey";

describe("ChatScopeKey", () => {
  it("rejects a blank project id", () => {
    expect(() => ChatScopeKey.assertValid({ projectId: "" })).toThrow();
    expect(() => ChatScopeKey.assertValid({ projectId: "p" })).not.toThrow();
  });
});
