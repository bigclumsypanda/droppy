import { describe, expect, it } from "vitest";

import { PiSilenceNudge } from "@/Application/Agents/Pi/Models/PiSilenceNudge";

function call(name: string)
{
  return { toolCall: { type: "toolCall", id: name, name, arguments: {} }, result: { content: [{ type: "text", text: "done" }], details: undefined } } as never;
}

function texts(result: unknown): string[]
{
  return ((result as { content?: { text: string }[] } | undefined)?.content ?? []).map((part) => part.text);
}

describe("PiSilenceNudge", () => {
  it("reminds a quiet agent to speak once its random wait has passed, and not again at once", () => {
    let clock = 0;
    const nudge = new PiSilenceNudge(() => clock, () => 0.5);

    clock = 5_500;
    expect(nudge.add(call("screen_point"), undefined)).toBeUndefined();

    clock = 6_200;
    const reminded = texts(nudge.add(call("screen_shot"), undefined));

    expect(reminded[0]).toBe("done");
    expect(reminded[1]).toBe("[6 s since you last said anything while you work. The user is watching: a few words on what you are doing now? (a say beside your next call)]");

    clock = 7_000;
    expect(nudge.add(call("screen_act"), undefined)).toBeUndefined();
  });

  it("counts quiet from Droppy's last word heard, not from the say call", () => {
    let clock = 0;
    // The say's words sound until 8 s, long after its call answered.
    let spokenUntil = Number.NEGATIVE_INFINITY;
    const nudge = new PiSilenceNudge(() => clock, () => 0, () => Math.min(spokenUntil, clock));

    clock = 1_000;
    nudge.add(call("say"), undefined);
    spokenUntil = 8_000;

    clock = 12_000;
    expect(nudge.add(call("watch_screen"), undefined)).toBeUndefined();

    clock = 13_000;
    expect(texts(nudge.add(call("watch_screen"), undefined))[1]).toContain("[5 s since you last said anything");
  });

  it("starts the wait over when the agent speaks, and leaves showing alone", () => {
    let clock = 0;
    const nudge = new PiSilenceNudge(() => clock, () => 0);

    clock = 4_900;
    nudge.add(call("say"), undefined);

    clock = 9_000;
    expect(nudge.add(call("show_markdown"), undefined)).toBeUndefined();
    expect(nudge.add(call("screen_look"), undefined)).toBeUndefined();

    clock = 10_000;
    expect(texts(nudge.add(call("screen_look"), undefined))[1]).toContain("[5 s since you last said anything");
  });
});
