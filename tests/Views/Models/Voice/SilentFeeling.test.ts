import { describe, expect, it } from "vitest";

import { PresentationToolChecks } from "@/Application/Agents/Tools/Presentation/PresentationToolChecks";
import { SilentFeeling } from "@/Views/Models/Voice/SilentFeeling";

const BASE = { agentId: "agent", mode: "chat" as const, contextKey: "k", turnId: "t" };

function say(input: Readonly<Record<string, unknown>>): Parameters<SilentFeeling["hear"]>[0]
{
  return { ...BASE, type: "tool-requested", stepNumber: 1, toolName: "say", toolCallId: "say-1", input: JSON.stringify(input) };
}

describe("SilentFeeling", () => {
  it("shows a feeling said without words for a few seconds, and none for words", () => {
    let now = 10;
    const silent = new SilentFeeling(() => now);

    silent.hear(say({ lines: [{ happy: "Hi!" }] }));
    expect(silent.current()).toBeNull();

    silent.hear(say({ feel: "proud" }));
    expect(silent.current()).toBe("proud");

    now += 5;
    expect(silent.current()).toBeNull();
  });

  it("lets say carry only a known feeling", () => {
    expect(PresentationToolChecks.say({ feel: "sly" })).toBeNull();
    expect(PresentationToolChecks.say({ feel: "grumpy-ish" })).toContain("feel must be one of");
    expect(PresentationToolChecks.say({})).toContain("say needs words");
  });
});
