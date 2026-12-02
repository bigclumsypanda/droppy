import { describe, expect, it } from "vitest";

import { WHITEBOARD_UNSEEN } from "@/Application/Agents/Config/AgentInstructions";
import { PiPresentationTurnEnd } from "@/Application/Agents/Pi/Models/PiPresentationTurnEnd";

function step(...calls: readonly { readonly name: string; readonly arguments?: Record<string, unknown> }[])
{
  return {
    isError: false,
    assistantMessage: { content: calls.map((call, index) => ({ type: "toolCall", id: `c${index}`, name: call.name, arguments: call.arguments ?? {} })) },
  } as never;
}

describe("PiPresentationTurnEnd", () => {
  it("ends a turn that spoke and showed, but not one still working", () => {
    expect(PiPresentationTurnEnd.ends(step({ name: "say" }, { name: "show_markdown" }))).toBe(true);
    expect(PiPresentationTurnEnd.ends(step({ name: "show_markdown" }))).toBe(false);
    expect(PiPresentationTurnEnd.ends(step({ name: "say" }, { name: "screen_look" }))).toBe(false);
  });

  it("goes on when the step opened a new screen and showed nothing on it", () => {
    // "Here is what is in the graph" with the screen still empty: the block it promised comes next.
    expect(PiPresentationTurnEnd.ends(step({ name: "say" }, { name: "new_whiteboard" }))).toBe(false);
    expect(PiPresentationTurnEnd.ends(step({ name: "new_whiteboard" }, { name: "say" }))).toBe(false);
    expect(PiPresentationTurnEnd.ends(step({ name: "show_markdown" }, { name: "new_whiteboard" }, { name: "say" }))).toBe(false);
  });

  it("ends as before when something was shown on the new screen, in any order with say", () => {
    expect(PiPresentationTurnEnd.ends(step({ name: "new_whiteboard" }, { name: "say" }, { name: "show_markdown" }))).toBe(true);
    expect(PiPresentationTurnEnd.ends(step({ name: "new_whiteboard" }, { name: "show_svg" }, { name: "say" }))).toBe(true);
    expect(PiPresentationTurnEnd.ends(step({ name: "say" }, { name: "new_whiteboard" }, { name: "show_markdown" }, { name: "show_svg" }))).toBe(true);
  });
});

describe("PiPresentationTurnEnd while observing", () => {
  const call = (name: string, ...others: readonly string[]) =>
    ({
      ...(step(...[name, ...others].map((each) => ({ name: each }))) as object),
      toolCall: { id: "c0", name, arguments: {} },
      result: { content: [{ type: "text", text: "said" }] },
    }) as never;

  it("keeps a turn that only spoke going, its say told to go on watching", () => {
    const merged = PiPresentationTurnEnd.merge(call("say"), undefined, () => "Observer mode is on: call watch_screen now.");

    expect(merged?.terminate).toBeUndefined();
    expect(JSON.stringify(merged?.content)).toContain("watch_screen");
  });

  it("ends it as before when nothing is watched, and the step's other calls still end", () => {
    expect(PiPresentationTurnEnd.merge(call("say"), undefined, () => null)?.terminate).toBe(true);
    expect(PiPresentationTurnEnd.merge(call("say"), undefined)?.terminate).toBe(true);
    expect(PiPresentationTurnEnd.merge(call("show_markdown", "say"), undefined, () => "go on")?.terminate).toBe(true);
  });

  it("keeps the step going once when what it showed went unseen, so the model may tell what it shows", () => {
    const unseen = { ...(call("show_markdown", "say") as object), result: { content: [{ type: "text", text: `Shown on the whiteboard. ${WHITEBOARD_UNSEEN}` }] } } as never;

    expect(PiPresentationTurnEnd.merge(unseen, undefined)?.terminate).toBeUndefined();
  });
});
