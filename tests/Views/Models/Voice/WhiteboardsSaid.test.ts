import type { ThreadMessage } from "@assistant-ui/react";
import { describe, expect, it } from "vitest";

import { SaidSections } from "@/Views/Models/Voice/SaidSections";
import { Whiteboards } from "@/Views/Models/Voice/Whiteboards";

function user(id: string, text: string): ThreadMessage
{
  return { id, role: "user", content: [{ type: "text", text }] } as unknown as ThreadMessage;
}

function assistant(id: string, parts: readonly unknown[]): ThreadMessage
{
  return { id, role: "assistant", content: parts } as unknown as ThreadMessage;
}

function call(id: string, toolName: string, args: Record<string, unknown>): unknown
{
  return { type: "tool-call", toolCallId: id, toolName, args, result: { ok: true } };
}

/** `count` says, `prefix1`…: the words are their ids. */
function says(prefix: string, count: number): readonly unknown[]
{
  return Array.from({ length: count }, (_, index) => call(`${prefix}${index + 1}`, "say", { text: `${prefix}${index + 1}.` }));
}

/** Each whiteboard as `id: its sections' keys | the things on it`. */
function sections(messages: readonly ThreadMessage[]): readonly string[]
{
  return Whiteboards.of(messages, false).map((whiteboard) =>
    `${whiteboard.id}: ${whiteboard.lines.map((line) => SaidSections.callOf(line.key)).join(" ")} | ${whiteboard.items.map((item) => item.id).join(" ")}`.trim()
  );
}

describe("Whiteboards, what was said on each whiteboard", () => {
  it("shows a line without its sounds and replays it with them, its feeling and its language", () => {
    const talk = [user("u1", "A joke"), assistant("a1", [call("s1", "say", { lines: [{ laughing: "Got you [laughter] there.", lang: "en" }] })])];
    const line = Whiteboards.of(talk, false)[0]?.lines[0];

    expect([line?.text, line?.spoken, line?.emotion, line?.language]).toEqual(["Got you there.", "Got you [laughter] there.", "laughing", "en"]);
  });

  it("cuts a transcript after eight says of one request: the rest is a new transcript under the same request", () => {
    const talk = [user("u1", "Tell me about cats"), assistant("a1", says("s", 9))];
    const whiteboards = Whiteboards.of(talk, false);

    expect(sections(talk)).toEqual(["u1: s1 s2 s3 s4 s5 s6 s7 s8 |", "u1:2: s9 |"]);
    expect(whiteboards.map((whiteboard) => [whiteboard.title, whiteboard.request])).toEqual([["Tell me about cats", "Tell me about cats"], ["Tell me about cats", "Tell me about cats"]]);
    expect(whiteboards[0]?.said).toBe("s1. s2. s3. s4. s5. s6. s7. s8.");
  });

  it("keeps up to sixteen says on a whiteboard it draws on, then goes on in a transcript", () => {
    const drawn = [user("u1", "Draw a cat"), assistant("a1", [call("cat", "show_svg", { svg: "<svg/>", title: "Cat" }), ...says("s", 17)])];

    expect(sections(drawn)).toEqual(["u1: s1 s2 s3 s4 s5 s6 s7 s8 s9 s10 s11 s12 s13 s14 s15 s16 | cat", "u1:2: s17 |"]);
  });

  it("takes what led to a thing that starts a new whiteboard along with it", () => {
    const placed = [
      user("u1", "Equation"),
      assistant("a1", [call("eq", "show_svg", { svg: "<svg/>", title: "x² = 4" }), call("s1", "say", { text: "Here it is." })]),
      user("u2", "A table"),
      assistant("a2", [call("s2", "say", { text: "Looking." }), call("s3", "say", { text: "Here." }), call("table", "show_markdown", { markdown: "|a|", area: "A1:D3" })]),
    ];

    expect(sections(placed)).toEqual(["u1: s1 | eq", "u2: s2 s3 | table"]);

    const crowded = [
      user("c1", "Five"),
      assistant("ca", ["a", "b", "c", "d"].flatMap((id) => [call(id, "show_markdown", { markdown: id }), call(`s${id}`, "say", { text: id })]).concat(call("e", "show_markdown", { markdown: "e" }))),
    ];

    expect(sections(crowded)).toEqual(["c1: sa sb sc | a b c d", "c1:2: sd | e"]);
  });

  it("keeps what was said about a drawing on its whiteboard when the agent opens a new one, and moves only from a whiteboard it showed nothing on", () => {
    const asked = [
      user("u1", "Two things"),
      assistant("a1", [
        call("s1", "say", { text: "First." }),
        call("one", "show_svg", { svg: "<svg/>", title: "One" }),
        call("s2", "say", { text: "That was one." }),
        call("s3", "say", { text: "Now the second." }),
        call("n", "new_whiteboard", { title: "Two" }),
        call("two", "show_svg", { svg: "<svg/>", title: "Two" }),
        call("s4", "say", { text: "And two." }),
      ]),
    ];

    expect(sections(asked)).toEqual(["u1: s1 s2 s3 | one", "u1:2: s4 | two"]);

    const talked = [user("t1", "Something new"), assistant("ta", [call("t-s1", "say", { text: "Sure." }), call("t-n", "new_whiteboard", { title: "New" }), call("t-s2", "say", { text: "Here." })])];

    expect(sections([...asked, ...talked])).toEqual(["u1: s1 s2 s3 | one", "u1:2: s4 | two", "t1: t-s1 t-s2 |"]);
  });

  it("draws what is shown after a cut transcript on the new whiteboard", () => {
    const talk = [user("u1", "Talk, then draw"), assistant("a1", [...says("s", 9), call("cat", "show_svg", { svg: "<svg/>", title: "Cat" })])];

    expect(sections(talk)).toEqual(["u1: s1 s2 s3 s4 s5 s6 s7 s8 |", "u1:2: s9 | cat"]);
  });

  it("counts a new request's says on a transcript from the start", () => {
    const talk = [user("u1", "Hello"), assistant("a1", says("a", 6)), user("u2", "More"), assistant("a2", says("b", 6))];

    expect(sections(talk)).toEqual(["u1: b1 b2 b3 b4 b5 b6 |"]);
  });

  it("books nothing for a say with no words", () => {
    const talk = [user("u1", "Hm"), assistant("a1", [call("s1", "say", { text: "" }), call("s2", "say", { text: "Yes." })])];

    expect(sections(talk)).toEqual(["u1: s2 |"]);
  });

  it("shows each line once its words sound, and keeps the voice on the whiteboard it has reached", () => {
    const talk = [user("u1", "Count"), assistant("a1", says("s", 9))];
    const whole = Whiteboards.of(talk, false);
    const atThree = Whiteboards.revealed(whole, { turn: 1, open: false, started: ["s1", "s2", "s3"] }, "u1");

    expect(atThree.map((whiteboard) => whiteboard.lines.map((line) => SaidSections.callOf(line.key)))).toEqual([["s1", "s2", "s3"], []]);
    expect(atThree[0]?.said).toBe("s1. s2. s3.");
    expect(Whiteboards.voiced(atThree)?.id).toBe("u1");
    expect(Whiteboards.shown(atThree, null).whiteboard?.id).toBe("u1");

    const atNine = Whiteboards.revealed(whole, { turn: 1, open: false, started: says("s", 9).map((_, index) => `s${index + 1}`) }, "u1");

    expect(Whiteboards.voiced(atNine)?.id).toBe("u1:2");
    expect(Whiteboards.shown(atNine, null).whiteboard?.id).toBe("u1:2");
    expect(Whiteboards.revealed(whole, { turn: 1, open: true, started: [] }, "u1").map((whiteboard) => whiteboard.lines.length)).toEqual([8, 1]);
  });
});
