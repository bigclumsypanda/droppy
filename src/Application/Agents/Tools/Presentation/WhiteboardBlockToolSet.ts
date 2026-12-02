import { PRESENTATION_LIMITS } from "../../Config/PresentationToolConfig";
import type { DroppyBoundTool } from "../../Interfaces/DroppyBoundTool";
import type { ConversationNotes } from "../../Models/ConversationNotes";
import type { DroppyToolOutcome } from "../../Types/DroppyToolOutcome";
import { AgentToolValidation } from "../AgentToolValidation";
import { PresentationToolChecks } from "./PresentationToolChecks";
import { PresentationToolSet } from "./PresentationToolSet";
import { ShownTextEdit } from "./ShownTextEdit";
import { WhiteboardFormChecks } from "./WhiteboardFormChecks";

/**
 * Blocks are numbered in the order shown in the chat (`#n` in the turn context's whiteboard lines); the whiteboard now
 * (`ConversationNotes`) lets a change be checked before it is accepted.
 */
export class WhiteboardBlockToolSet
{
  static create(notes: ConversationNotes | null): readonly DroppyBoundTool[]
  {
    return [WhiteboardBlockToolSet.showForm(), WhiteboardBlockToolSet.editShown(notes), WhiteboardBlockToolSet.markShown(notes)];
  }

  private static showForm(): DroppyBoundTool
  {
    return PresentationToolSet.bind(
      AgentToolValidation.defineReadTool({
        name: "show_form",
        description:
          'Show a form or quiz with one Submit. Each question is a choice (options), blanks to fill ([?] in its text, outside $…$) or a free answer (neither). Math as $…$ (in JSON write \\\\frac). answer, optional: the right option numbers ("2", "1,3") or blank values ("4 | 8"); Droppy grades on submit. The answers come as the user\'s next message.',
        inputSchema: AgentToolValidation.objectSchema({
          area: PresentationToolChecks.areaSchema(),
          title: { type: "string" },
          intro: { type: "string", description: "Optional Markdown above the questions." },
          questions: {
            type: "array",
            minItems: 1,
            maxItems: PRESENTATION_LIMITS.formQuestions,
            items: {
              type: "object",
              additionalProperties: false,
              required: ["text"],
              properties: {
                text: { type: "string" },
                options: { type: "array", items: { type: "string" }, maxItems: PRESENTATION_LIMITS.formOptions },
                multiple: { type: "boolean" },
                answer: { type: "string" },
              },
            },
          },
        }, ["questions"]),
        validateFields: (input) => PresentationToolChecks.area(input) ?? WhiteboardFormChecks.form(input),
      }),
      "Shown; the answers come as the user's next message.",
    );
  }

  private static editShown(notes: ConversationNotes | null): DroppyBoundTool
  {
    const definition = AgentToolValidation.defineReadTool({
      name: "edit_shown",
      description:
        "Change a block on the whiteboard in place instead of showing it again. text replaces its whole Markdown, HTML or SVG; edits replace words in any of its texts (title, question, answers).",
      inputSchema: AgentToolValidation.objectSchema({
        block: { type: "integer", description: "Its number, #n on the whiteboard." },
        title: { type: "string" },
        text: { type: "string" },
        edits: {
          type: "array",
          items: { type: "object", additionalProperties: false, required: ["find", "replace"], properties: { find: { type: "string" }, replace: { type: "string" } } },
        },
      }, ["block"]),
      validateFields: (input) => {
        if (input["title"] === undefined && input["text"] === undefined && !Array.isArray(input["edits"])) {
          return "give title, text or edits";
        }

        return input["text"] === undefined ? null : PresentationToolChecks.text(input["text"], "text", PRESENTATION_LIMITS.documentChars);
      },
    });

    return WhiteboardBlockToolSet.bound(definition, notes, (input, block) => {
      const edits = Array.isArray(input["edits"]) ? input["edits"] as readonly Readonly<Record<string, unknown>>[] : [];

      for (const edit of edits) {
        const find = typeof edit["find"] === "string" ? edit["find"] : "";

        if (block !== null && !block.texts.some((text) => ShownTextEdit.locate(text, find) !== null)) {
          return `"${find.slice(0, 80)}" is not in #${String(input["block"])}; its text starts: ${block.texts.join(" | ").slice(0, 600)}`;
        }
      }

      return null;
    }, "Changed on the whiteboard.");
  }

  private static markShown(notes: ConversationNotes | null): DroppyBoundTool
  {
    const definition = AgentToolValidation.defineReadTool({
      name: "mark_shown",
      description: "Record on a choice what the user answered in words (picked: the answer numbers; [] when they skipped it), or grade a form's answers (marks).",
      inputSchema: AgentToolValidation.objectSchema({
        block: { type: "integer" },
        picked: { type: "array", items: { type: "integer" } },
        marks: {
          type: "array",
          items: { type: "object", additionalProperties: false, required: ["q", "ok"], properties: { q: { type: "integer" }, ok: { type: "boolean" }, note: { type: "string" } } },
        },
      }, ["block"]),
      validateFields: (input) => Array.isArray(input["picked"]) || Array.isArray(input["marks"]) ? null : "give picked (a choice) or marks (a form)",
    });

    return WhiteboardBlockToolSet.bound(definition, notes, (input, block) => {
      if (block === null) {
        return null;
      }

      const marks = Array.isArray(input["marks"]) ? (input["marks"] as readonly Readonly<Record<string, unknown>>[]).map((mark) => mark["q"]) : [];
      const numbers: readonly unknown[] = Array.isArray(input["picked"]) ? input["picked"] as unknown[] : marks;
      const wrong = numbers.find((number) => typeof number !== "number" || number < 1 || number > block.parts);
      const what = block.kind === "form" ? "questions" : "answers";

      return wrong === undefined ? null : `#${String(input["block"])} has ${block.parts} ${what}; ${JSON.stringify(wrong)} is not one`;
    }, "Marked on the whiteboard.");
  }

  /**
   * Refused once the conversation moved on, or when the block is not on the whiteboard (a number past the last one may be a
   * block this answer just showed, which the whiteboard has not caught up with).
   */
  private static bound(
    definition: Omit<DroppyBoundTool, "handle">,
    notes: ConversationNotes | null,
    check: (input: Readonly<Record<string, unknown>>, block: ReturnType<ConversationNotes["block"]>) => string | null,
    summary: string,
  ): DroppyBoundTool
  {
    return {
      ...definition,
      handle: (input, context): Promise<DroppyToolOutcome> => {
        if (!context.isCurrent()) {
          return Promise.resolve({ ok: false, error: "the conversation moved on; nothing changed" });
        }

        const number = Number(input["block"]);
        const block = notes?.block(number) ?? null;

        if (notes !== null && block === null && number <= notes.lastBlock()) {
          return Promise.resolve({ ok: false, error: `#${number} is not on the whiteboard now; nothing changed` });
        }

        const problem = check(input, block);

        return Promise.resolve(problem === null ? { ok: true, summary } : { ok: false, error: `${problem}; nothing changed` });
      },
    };
  }
}
