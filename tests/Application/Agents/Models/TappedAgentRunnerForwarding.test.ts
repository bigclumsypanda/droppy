import { describe, expect, it, vi } from "vitest";

import type { DocumentAgentRunner } from "@/Application/Agents/Interfaces/DocumentAgentRunner";
import type { TurnInboxes } from "@/Application/Agents/Interfaces/TurnInboxes";
import { AgentEventTap } from "@/Application/Agents/Models/AgentEventTap";
import { TappedAgentRunner } from "@/Application/Agents/Models/TappedAgentRunner";

describe("TappedAgentRunner", () => {
  it("passes the turn machine's calls through to the runner it taps", () => {
    const listenTo = vi.fn();
    const yieldTools = vi.fn();

    const inner = {
      kind: "pi",
      contextKeyFor: () => null,
      switchContext: () => undefined,
      runTurn: vi.fn(),
      abort: () => undefined,
      yieldTools,
      controlling: () => true,
      listenTo,
    } as unknown as DocumentAgentRunner;

    const tapped = new TappedAgentRunner(inner, new AgentEventTap());
    const inboxes = { of: vi.fn() } as unknown as TurnInboxes;

    tapped.listenTo(inboxes);
    tapped.yieldTools("control");

    expect(listenTo).toHaveBeenCalledWith(inboxes);
    expect(yieldTools).toHaveBeenCalledWith("control");
    expect(tapped.controlling()).toBe(true);
  });
});
