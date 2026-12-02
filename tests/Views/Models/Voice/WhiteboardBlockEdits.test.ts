import type { ThreadMessage } from "@assistant-ui/react";
import { describe, expect, it } from "vitest";

import { ConversationNotes } from "@/Application/Agents/Models/ConversationNotes";
import { PresentationToolSet } from "@/Application/Agents/Tools/Presentation/PresentationToolSet";
import { LatexEscapes } from "@/Views/Models/Voice/LatexEscapes";
import { WhiteboardDescription } from "@/Views/Models/Voice/WhiteboardDescription";
import { WhiteboardFormAnswers } from "@/Views/Models/Voice/WhiteboardFormAnswers";
import { WhiteboardFormReader } from "@/Views/Models/Voice/WhiteboardFormReader";
import { WhiteboardFormText } from "@/Views/Models/Voice/WhiteboardFormText";
import { Whiteboards } from "@/Views/Models/Voice/Whiteboards";

function user(id: string, text: string): ThreadMessage
{
  return { id, role: "user", content: [{ type: "text", text }] } as unknown as ThreadMessage;
}

function assistant(id: string, parts: readonly unknown[]): ThreadMessage
{
  return { id, role: "assistant", content: parts } as unknown as ThreadMessage;
}

function call(id: string, toolName: string, args: Record<string, unknown>, isError = false): unknown
{
  return { type: "tool-call", toolCallId: id, toolName, args, result: { ok: !isError }, isError };
}

const COFFEE = { question: "Which coffee?", options: [{ label: "Latte" }, { label: "Espresso" }, { label: "Mocha" }] };

describe("whiteboard blocks the agent changes", () => {
  it("numbers blocks through the chat and changes one in place, keeping its number", () => {
    const messages = [
      user("u1", "Notes"),
      assistant("a1", [call("n", "show_markdown", { title: "Notes", markdown: "Speed is 5 m/s." }), call("q", "show_choices", COFFEE)]),
      user("u2", "fix it"),
      assistant("a2", [call("e", "edit_shown", { block: 1, edits: [{ find: "5  m/s", replace: "7 m/s" }] }), call("bad", "edit_shown", { block: 1, text: "ignored" }, true)]),
    ];

    const [whiteboard] = Whiteboards.of(messages, false);
    const notes = whiteboard?.items[0];

    expect(whiteboard?.items.map((item) => item.number)).toEqual([1, 2]);
    expect(notes?.kind === "markdown" && notes.markdown).toBe("Speed is 7 m/s.");
    expect(WhiteboardDescription.lines(whiteboard?.items ?? []).slice(1, 3)).toEqual(['- #1 show_markdown "Notes"', '- #2 show_choices "Which coffee?" answered in words, not marked']);
  });

  it("marks a choice answered in words, or skipped", () => {
    const answered = Whiteboards.of([
      user("u1", "?"),
      assistant("a1", [call("q", "show_choices", COFFEE)]),
      user("u2", "I like latte"),
      assistant("a2", [call("m", "mark_shown", { block: 1, picked: [1] })]),
    ], false);

    const skipped = Whiteboards.of([
      user("u1", "?"),
      assistant("a1", [call("q", "show_choices", COFFEE)]),
      user("u2", "never mind"),
      assistant("a2", [call("m", "mark_shown", { block: 1, picked: [] })]),
    ], false);

    expect(WhiteboardDescription.lines(answered[0]?.items ?? [])[1]).toBe('- #1 show_choices "Which coffee?" answered: 1');
    expect(WhiteboardDescription.lines(skipped[0]?.items ?? [])[1]).toBe('- #1 show_choices "Which coffee?" skipped');
  });

  it("refuses words that are not in the block, and a block that is not on the whiteboard", async () => {
    const notes = new ConversationNotes();
    notes.setWhiteboard([], new Map([[3, { kind: "markdown", texts: ["Speed is 5 m/s."], parts: 0 }], [4, { kind: "choices", texts: ["?"], parts: 3 }]]));
    const tools = PresentationToolSet.create(notes);

    const run = async (name: string, input: Record<string, unknown>) => {
      const tool = tools.find((candidate) => candidate.name === name)!;

      return tool.handle(input, { isCurrent: () => true } as never);
    };

    expect(await run("edit_shown", { block: 3, edits: [{ find: "5\nm/s", replace: "7 m/s" }] })).toMatchObject({ ok: true });
    expect(await run("edit_shown", { block: 3, edits: [{ find: "10 m/s", replace: "7 m/s" }] })).toMatchObject({ ok: false });
    expect(await run("edit_shown", { block: 1, text: "x" })).toMatchObject({ ok: false });
    expect(await run("mark_shown", { block: 4, picked: [4] })).toMatchObject({ ok: false });
    expect(await run("mark_shown", { block: 4, picked: [2] })).toMatchObject({ ok: true });
    // A block past the last one may be one this answer has just shown.
    expect(await run("edit_shown", { block: 9, text: "x" })).toMatchObject({ ok: true });
  });
});

describe("forms", () => {
  const questions = WhiteboardFormReader.questions([
    { text: "Solve $2x+3=11$", options: ["3", "4", "5"], answer: "2" },
    { text: "So $x=$ [?] and $2x=$ [?]", answer: "4 | 8" },
    { text: "Why?" },
  ]);

  it("sends the answers as one message, graded where the agent said what is right, and reads them back", () => {
    const message = WhiteboardFormAnswers.format(5, questions, [["2"], ["4", "9"], ["because\nboth sides"]]);

    expect(message).toBe("Form #5 answers:\n1. (2) 4 [ok]\n2. 4 | 9 [wrong]\n3. because both sides");
    expect(WhiteboardFormAnswers.parse(message, 5, questions)).toEqual([["2"], ["4", "9"], ["because both sides"]]);
    expect(WhiteboardFormAnswers.parse(message, 6, questions)).toBeNull();
    expect(WhiteboardFormAnswers.format(5, questions, [[], ["4", ""], [""]])).toBe("Form #5 answers:\n1. - [wrong]\n2. 4 | ? [wrong]\n3. -");
  });

  it("puts back LaTeX commands JSON turned into control characters, inside formulas only", () => {
    expect(LatexEscapes.repair("$\frac{1}{2} \times 3$ and\nnext")).toBe("$\\frac{1}{2} \\times 3$ and\nnext");
  });
});

describe("WhiteboardFormText", () => {
  it("keeps the formula around a blank a model put inside it", () => {
    expect(WhiteboardFormText.pieces("Fill: $(a+b)^2 = a^2 + 2ab + [?]$ ok")).toEqual(["Fill: $(a+b)^2 = a^2 + 2ab +$", " ok"]);
    expect(WhiteboardFormText.pieces("$x=$ [?] and $y = [?] + 1$")).toEqual(["$x=$ ", " and $y =$", "$+ 1$"]);
  });
});
