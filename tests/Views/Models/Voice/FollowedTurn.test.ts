import { describe, expect, it } from "vitest";

import type { AgentTurnSignal } from "@/Application/Agents/Types/AgentTurnSignal";
import { FollowedTurn } from "@/Views/Models/Voice/FollowedTurn";

const started = (chatId: string): AgentTurnSignal => ({ kind: "started", chatId });
const said = (chatId: string): AgentTurnSignal => ({ kind: "event", chatId, event: { type: "text-delta", text: "hi" } as never });
const ended = (chatId: string): AgentTurnSignal => ({ kind: "ended", chatId, failed: false });

describe("FollowedTurn", () => {
  it("follows the turn of the chat on screen and lets another chat's turn go unheard", () => {
    const followed = new FollowedTurn();

    expect(followed.admits(started("b"), "a")).toBe(false);
    expect(followed.admits(said("b"), "a")).toBe(false);
    expect(followed.admits(started("a"), "a")).toBe(true);
    expect(followed.admits(said("a"), "a")).toBe(true);
    expect(followed.admits(ended("b"), "a")).toBe(false);
    expect(followed.admits(ended("a"), "a")).toBe(true);
  });

  it("says nothing more of a turn whose chat the user left, and still hears its end", () => {
    const followed = new FollowedTurn();

    followed.admits(started("a"), "a");
    followed.leave();

    expect(followed.admits(said("a"), null)).toBe(false);
    expect(followed.admits(ended("a"), "b")).toBe(true);
    expect(followed.admits(said("a"), "a")).toBe(false);
  });

  it("hears the first turn of a new chat, which has no id on screen yet", () => {
    const followed = new FollowedTurn();

    followed.leave();

    expect(followed.admits(started("new"), null)).toBe(true);
    expect(followed.admits(said("new"), null)).toBe(true);
    expect(followed.admits(said("new"), "new")).toBe(true);
  });
});
