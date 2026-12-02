import { describe, expect, it } from "vitest";

import type { AgentTurnSignal } from "@/Application/Agents/Types/AgentTurnSignal";
import { ActivityWording } from "@/Views/Models/Voice/ActivityWording";
import { AgentActivity } from "@/Views/Models/Voice/AgentActivity";
import { AGENT_ACTIVITY_PACE } from "@/Views/Models/Voice/Config/AgentActivityConfig";

const event = (type: string, toolName = ""): AgentTurnSignal => ({ kind: "event", chatId: "a", event: { type, toolName, toolCallId: "1", stepNumber: 1 } as never });

describe("AgentActivity", () => {
  it("thinks from the turn's start, does what its tools do, and is done when the turn ends", () => {
    const activity = new AgentActivity();
    const seen: unknown[] = [];

    activity.subscribe(() => seen.push(activity.current));
    activity.hear({ kind: "started", chatId: "a" });
    activity.hear(event("tool-requested", "read_file"));
    activity.hear(event("tool-result", "read_file"));
    activity.hear(event("tool-requested", "screen_act"));
    activity.hear(event("tool-requested", "mcp_figma_export"));
    // Speaking is the answer itself: the bubble keeps what was being done (the voice hides it while it speaks).
    activity.hear(event("tool-requested", "say"));
    activity.hear({ kind: "ended", chatId: "a", failed: false });

    expect(seen).toEqual(["thinking", "reading", "thinking", "clicking", "writing", null]);
  });

  it("goes on watching when a remark said beside watch_screen ends", () => {
    const activity = new AgentActivity();
    const call = (type: string, toolName: string, toolCallId: string): AgentTurnSignal => ({ kind: "event", chatId: "a", event: { type, toolName, toolCallId, stepNumber: 2 } as never });

    activity.hear({ kind: "started", chatId: "a" });
    activity.hear(call("tool-requested", "say", "remark"));
    activity.hear(call("tool-requested", "watch_screen", "watch"));
    activity.hear(call("tool-result", "say", "remark"));

    expect(activity.current).toBe("watching");

    activity.hear(call("tool-result", "watch_screen", "watch"));

    expect(activity.current).toBe("thinking");
  });

  it("watches and listens once asked to hear the computer's sound, until asked to stop", () => {
    const activity = new AgentActivity();

    const watch = (toolCallId: string, input?: string): AgentTurnSignal => ({
      kind: "event",
      chatId: "a",
      event: { type: "tool-requested", toolName: "watch_screen", toolCallId, stepNumber: 1, input } as never,
    });

    activity.hear({ kind: "started", chatId: "a" });
    activity.hear(watch("w1", '{"sound":true}'));
    expect(activity.current).toBe("hearing");

    activity.hear(watch("w2", "{}"));
    expect(activity.current).toBe("hearing");

    activity.hear(watch("w3", '{"sound": false}'));
    expect(activity.current).toBe("watching");
  });
});

describe("ActivityWording", () => {
  it("says a tool's own word, and thinking with another word when it comes back or goes on", () => {
    const wording = new ActivityWording();
    const first = wording.key("thinking", 0);

    expect(wording.key("searching", 100)).toBe("activity.searching");

    const again = wording.key("thinking", 200);

    expect(again).not.toBe(first);
    expect(wording.key("thinking", 200 + AGENT_ACTIVITY_PACE.rethinkMs)).not.toBe(again);
    expect(wording.key(null, 0)).toBeNull();
  });
});
