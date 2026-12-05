import type { ThreadMessage } from "@assistant-ui/react";
import { describe, expect, it } from "vitest";

import { WhiteboardDescription } from "@/Views/Models/Voice/WhiteboardDescription";
import { Whiteboards } from "@/Views/Models/Voice/Whiteboards";

function user(id: string, text: string): ThreadMessage
{
  return { id, role: "user", content: [{ type: "text", text }] } as unknown as ThreadMessage;
}

function assistant(id: string, parts: readonly unknown[]): ThreadMessage
{
  return { id, role: "assistant", content: parts } as unknown as ThreadMessage;
}

function call(id: string, toolName: string, args: Record<string, unknown>, finished = true): unknown
{
  return { type: "tool-call", toolCallId: id, toolName, args, ...(finished ? { result: { ok: true } } : {}) };
}

/** The whiteboards as the user sees them once everything has been said: `id: kinds`. */
function seen(messages: readonly ThreadMessage[]): readonly string[]
{
  return Whiteboards.revealed(Whiteboards.of(messages, false), { turn: 0, open: true, started: [] }, null).map((whiteboard) =>
    `${whiteboard.id}: ${whiteboard.items.map((item) => item.id).join(" ")}`
  );
}

describe("Whiteboards", () => {
  const conversation = [
    user("u1", "Hi"),
    assistant("a1", [call("c1", "say", { text: "Hello there!" })]),
    user("u2", "Show a diagram"),
    assistant("a2", [
      call("c2", "say", { text: "Here it is." }),
      call("c3", "show_svg", { svg: "<svg/>", title: "Diagram" }),
      call("c4", "show_choices", { question: "What next?", options: [{ label: "Yes" }, { label: "No" }] }),
    ]),
  ];

  it("keeps one whiteboard from request to request, with the latest request, what was said for it and every call", () => {
    const whiteboards = Whiteboards.of(conversation, false);

    expect(whiteboards.map((board) => [board.id, board.number, board.title, board.request, board.said, board.turn])).toEqual([[
      "u1",
      1,
      "Show a diagram",
      "Show a diagram",
      "Here it is.",
      "u2",
    ]]);

    expect(whiteboards[0]?.items.map((item) => `${item.kind}:${item.turn}`)).toEqual(["svg:u2", "choices:u2"]);
    expect(whiteboards[0]?.calls.map((item) => `${item.name}:${item.state}`)).toEqual(["say:done", "say:done", "show_svg:done", "show_choices:done"]);
  });

  it("adds what a later request shows to the whiteboard, and closes a question the user went on from", () => {
    const more = [...conversation, user("u3", "Yes"), assistant("a3", [call("c5", "say", { text: "A chart." }), call("c6", "show_html", { html: "<p/>", title: "Chart" })])];
    const whiteboards = Whiteboards.of(more, false);

    expect(seen(more)).toEqual(["u1: c3 c4 c6"]);
    expect(whiteboards[0]?.items.map((item) => item.answer)).toEqual(["Yes", "Yes", null]);
    expect(whiteboards[0]).toMatchObject({ title: "Show a diagram", request: "Yes", said: "A chart." });
  });

  it("puts a thing on the cells it names: free ones add to the whiteboard, taken ones are replaced", () => {
    const placed = [
      user("u1", "Equation"),
      assistant("a1", [call("eq", "show_markdown", { markdown: "x² = 4", area: "A1:B3" })]),
      user("u2", "Chart"),
      assistant("a2", [call("plot", "show_html", { html: "<p/>", area: "C1:D3" })]),
      user("u3", "Another chart"),
      assistant("a3", [call("plot2", "show_html", { html: "<b/>", area: "C1:D2" })]),
    ];

    expect(seen(placed.slice(0, 4))).toEqual(["u1: eq plot"]);
    expect(seen(placed)).toEqual(["u1: eq plot2"]);
    expect(Whiteboards.of(placed, false)[0]?.items.find((item) => item.id === "plot")?.replacedBy).toBe("plot2");
  });

  it("starts a new whiteboard when the agent asks, when a thing covers the whiteboard and when there is no room", () => {
    const asked = [
      ...conversation,
      user("u3", "Another topic"),
      assistant("a3", [call("s", "say", { text: "Good." }), call("n", "new_whiteboard", { title: "Birds" }), call("bird", "show_image", { query: "penguin" })]),
    ];

    const whiteboards = Whiteboards.of(asked, false);

    expect(seen(asked)).toEqual(["u1: c3 c4", "u3: bird"]);

    expect(whiteboards.map((board) => [board.title, board.request, board.said])).toEqual([["Show a diagram", "Show a diagram", "Here it is."], [
      "Birds",
      "Another topic",
      "Good.",
    ]]);

    // A chat kept from before the whiteboard named the tool new_screen.
    const kept = [...conversation, user("u3", "Another topic"), assistant("a3", [call("n", "new_screen", { title: "Birds" }), call("bird", "show_image", { query: "penguin" })])];

    expect(seen(kept)).toEqual(["u1: c3 c4", "u3: bird"]);

    const whole = [...conversation, user("u3", "Table"), assistant("a3", [call("table", "show_markdown", { markdown: "|a|", area: "A1:D3" })])];

    expect(seen(whole)).toEqual(["u1: c3 c4", "u3: table"]);

    const crowded = [user("u1", "One"), assistant("a1", ["a", "b", "c", "d", "e"].map((id) => call(id, "show_markdown", { markdown: id })))];

    expect(seen(crowded)).toEqual(["u1: a b c d", "u1:2: e"]);
  });

  it("takes a new whiteboard for an answer that replaced everything shown before it, and keeps the earlier one whole", () => {
    const halves = [
      user("u1", "First"),
      assistant("a1", [call("l1", "show_markdown", { markdown: "left", area: "A1:B3" }), call("r1", "show_svg", { svg: "<svg/>", area: "C1:D3" })]),
      user("u2", "Second"),
      assistant("a2", [call("l2", "show_markdown", { markdown: "left2", area: "A1:B3" }), call("r2", "show_svg", { svg: "<svg/>", area: "C1:D3" })]),
    ];

    // While only the left half is replaced the answer goes on the same whiteboard.
    expect(seen([...halves.slice(0, 3), assistant("a2", [call("l2", "show_markdown", { markdown: "left2", area: "A1:B3" })])])).toEqual(["u1: r1 l2"]);
    expect(seen(halves)).toEqual(["u1: l1 r1", "u2: l2 r2"]);

    // An answer that changes its own thing stays where it is.
    const own = [user("u1", "One"), assistant("a1", [call("v1", "show_markdown", { markdown: "1", area: "A1:B3" }), call("v2", "show_markdown", { markdown: "2", area: "A1:B3" })])];

    expect(seen(own)).toEqual(["u1: v2"]);
  });

  it("an empty new whiteboard is not opened twice, and a request that shows nothing stays on the whiteboard it found", () => {
    const first = [user("u1", "Let's begin"), assistant("a1", [call("n", "new_whiteboard", {}), call("m", "show_markdown", { markdown: "m" })])];

    expect(seen(first)).toEqual(["u1: m"]);

    const talk = [...first, user("u2", "And more?"), assistant("a2", [call("s", "say", { text: "That's all." })])];

    expect(Whiteboards.of(talk, false)).toMatchObject([{ id: "u1", request: "And more?", said: "That's all.", turn: "u2" }]);
  });

  it("holds each thing of the exchange being spoken until the words before it sound, and nothing shown earlier", () => {
    const turn = [
      user("u0", "Notes"),
      assistant("a0", [call("old", "show_markdown", { markdown: "Old", area: "A1:B3" }), call("keep", "show_markdown", { markdown: "Stays", area: "C3:D3" })]),
      user("u1", "Show a diagram"),
      assistant("a1", [
        call("early", "show_markdown", { markdown: "Notes", area: "C1:D1" }),
        call("s1", "say", { text: "Here it is." }),
        call("d1", "show_svg", { svg: "<svg/>", area: "A1:B3" }),
        call("s2", "say", { text: "And now a question." }),
        call("q1", "show_choices", { question: "What next?", options: [{ label: "Yes" }, { label: "No" }], area: "C2:D2" }),
      ]),
    ];

    const whiteboards = Whiteboards.of(turn, true);

    const ids = (started: readonly string[], open = false): readonly string[] => Whiteboards.revealed(whiteboards, { turn: 1, open, started }, "u1")[0]?.items.map((item) => item.id) ?? [];

    expect(whiteboards[0]?.items.map((item) => item.after)).toEqual([null, null, null, "s1", "s2"]);
    expect(ids([])).toEqual(["old", "keep"]);
    // The drawing takes the old notes' cells only once it is on the whiteboard.
    expect(ids(["s1"])).toEqual(["keep", "early", "d1"]);
    expect(ids(["s1", "s2"])).toEqual(["keep", "early", "d1", "q1"]);
    expect(ids([], true)).toEqual(["keep", "early", "d1", "q1"]);
    // Another exchange holds nothing back: everything is on the whiteboard.
    expect(Whiteboards.revealed(whiteboards, { turn: 1, open: false, started: [] }, null)[0]?.items.map((item) => item.id)).toEqual(["keep", "early", "d1", "q1"]);
  });

  it("keeps the previous whiteboard, grayed, while the agent has put nothing on a new one yet", () => {
    const asked = [...conversation, user("u3", "And more?")];
    const waiting = Whiteboards.of(asked, true);

    expect(waiting.at(-1)).toMatchObject({ id: "u1", live: true });
    // The same whiteboard goes on: it stays as it is while the agent answers.
    expect(Whiteboards.shown(waiting, null)).toMatchObject({ whiteboard: { id: "u1" }, dimmed: false, pinned: false });

    const fresh = Whiteboards.of([...asked, assistant("a3", [call("n", "new_whiteboard", {}), call("c5", "say", { text: "Of course." }, false)])], true);

    expect(fresh.map((whiteboard) => whiteboard.id)).toEqual(["u1", "u3"]);
    expect(Whiteboards.shown(fresh, null)).toMatchObject({ whiteboard: { id: "u1" }, dimmed: true });
    expect(fresh.at(-1)?.calls.at(-1)?.state).toBe("running");

    const showing = Whiteboards.of([...asked, assistant("a3", [call("n", "new_whiteboard", {}), call("c6", "show_markdown", { markdown: "**More**" }, false)])], true);

    expect(Whiteboards.shown(showing, null)).toMatchObject({ whiteboard: { id: "u3" }, dimmed: false });
  });

  it("shows a finished whiteboard the agent only talked on as it is", () => {
    const whiteboards = Whiteboards.of(conversation.slice(0, 2), false);

    expect(Whiteboards.shown(whiteboards, null)).toMatchObject({ whiteboard: { id: "u1", items: [], said: "Hello there!" }, dimmed: false });
  });

  it("shows a whiteboard the user went back to, and the newest when that is the one picked", () => {
    const whiteboards = Whiteboards.of([...conversation, user("u3", "New"), assistant("a3", [call("n", "new_whiteboard", {}), call("m", "show_markdown", { markdown: "m" })])], false);

    expect(Whiteboards.shown(whiteboards, "u1")).toMatchObject({ whiteboard: { id: "u1" }, pinned: true });
    expect(Whiteboards.shown(whiteboards, "u3")).toMatchObject({ whiteboard: { id: "u3" }, pinned: false });
    expect(Whiteboards.shown(whiteboards, "gone")).toMatchObject({ whiteboard: { id: "u3" }, pinned: false });
    expect(Whiteboards.shown([], null)).toEqual({ whiteboard: null, dimmed: false, pinned: false });
  });

  it("keeps each say of an answer apart, with when it was asked for", () => {
    const say = (id: string, text: string, startedAt: string | null) => ({ ...(call(id, "say", { text }) as object), artifact: { tool: { status: "succeeded", startedAt } } });
    const [whiteboard] = Whiteboards.of([user("u1", "Play"), assistant("a1", [say("s1", "Opening the game.", "2026-11-26T05:00:01.000Z"), say("s2", "Two pairs.", null)])], false);

    expect(whiteboard?.lines.map((line) => [line.key, line.text, line.spoken, line.emotion, line.at])).toEqual([
      ["s1#text", "Opening the game.", "Opening the game.", "neutral", "2026-11-26T05:00:01.000Z"],
      ["s2#text", "Two pairs.", "Two pairs.", "neutral", null],
    ]);

    expect(whiteboard?.said).toBe("Opening the game. Two pairs.");
  });

  it("keeps each line of one say apart too, a section of its own, as a model that says it all in one call writes it", () => {
    const lines = [{ loving: "A keepsake: me at the river at sunset." }, { curious: "Shall I save it to the desktop?" }];
    const [whiteboard] = Whiteboards.of([user("u1", "A photo"), assistant("a1", [call("s1", "say", { lines })])], false);

    expect(whiteboard?.lines.map((line) => [line.key, line.text])).toEqual([["s1#0", "A keepsake: me at the river at sunset."], ["s1#1", "Shall I save it to the desktop?"]]);
    expect(whiteboard?.said).toBe("A keepsake: me at the river at sunset. Shall I save it to the desktop?");
  });

  it("puts a tool call a small model wrote as text on the whiteboard; the text itself is never said", () => {
    const whiteboards = Whiteboards.of([user("u1", "Causes?"), assistant("a1", [{ type: "text", text: 'Look. <show_markdown markdown="## Causes" title="Causes"> What comes next?' }])], false);

    expect(whiteboards[0]?.said).toBe("");
    expect(whiteboards[0]?.items[0]).toMatchObject({ kind: "markdown", markdown: "## Causes", title: "Causes", after: null });

    const fresh = Whiteboards.of([
      user("u1", "One"),
      assistant("a1", [call("m", "show_markdown", { markdown: "m" })]),
      user("u2", "Two"),
      assistant("a2", [{ type: "text", text: 'A new whiteboard. <new_whiteboard> <show_svg svg="<svg/>">' }]),
    ], false);

    expect(fresh.map((whiteboard) => whiteboard.items.map((item) => item.kind))).toEqual([["markdown"], ["svg"]]);
  });

  it("shows nothing of a call the turn was cut off in, and keeps what was said before it", () => {
    const cut = [
      user("u1", "Draw it"),
      assistant("a1", [call("s", "say", { text: "Drawing." }, false), call("half", "show_html", { html: "<div><canv" }, false)]),
    ];

    // While it streams the drawing is on its way; once the turn is over without it, it was never shown.
    expect(Whiteboards.of(cut, true)[0]?.items.map((item) => item.id)).toEqual(["half"]);
    expect(Whiteboards.of(cut, false)[0]).toMatchObject({ items: [], said: "Drawing." });
    expect(Whiteboards.of(cut, false)[0]?.calls.map((item) => item.name)).toEqual(["say"]);

    // Read back from the chat's record every call has a result: the record's status tells the one never made.
    const recorded = (id: string, status: string): unknown => ({ type: "tool-call", toolCallId: id, toolName: "show_html", args: { html: "<p/>" }, result: null, artifact: { tool: { status } } });
    const reopened = Whiteboards.of([user("u1", "Draw it"), assistant("a1", [recorded("made", "succeeded"), recorded("half", "requested")])], false);

    expect(reopened[0]?.items.map((item) => item.id)).toEqual(["made"]);
  });

  it("tells the agent what the whiteboard holds and where there is room", () => {
    const placed = Whiteboards.of([user("u1", "Equation"), assistant("a1", [call("eq", "show_markdown", { markdown: "## Quadratic equation\nx² = 4", area: "A1:B3" })])], false);

    expect(WhiteboardDescription.lines(placed[0]?.items ?? [])).toEqual(["Whiteboard now:", '- #1 A1:B3: show_markdown "Quadratic equation"', "- free cells: C1:D3"]);

    const loose = Whiteboards.of([user("u1", "Diagram"), assistant("a1", [call("d", "show_svg", { svg: "<svg/>", title: "Diagram" })])], false);

    expect(WhiteboardDescription.lines(loose[0]?.items ?? [])).toEqual(["Whiteboard now (1 of 4 things, arranged by the app):", '- #1 show_svg "Diagram"', "- a thing shown with no area joins them"]);
    expect(WhiteboardDescription.lines([])).toEqual(["Whiteboard now: empty."]);
  });

  it("heads a whiteboard with what the user wrote, a picture's chip left out and a mention by its name", () => {
    const whiteboards = Whiteboards.of([user("pic1", "what is on :attachment[Image #1]{name=att-9} in :file[notes.md]{name=f-2}?"), assistant("pic2", [{ type: "text", text: "A cat." }])], false);

    expect(whiteboards[0]?.request).toBe("what is on in @notes.md?");
  });
});
