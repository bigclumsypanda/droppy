import { SayScript } from "@/Application/Speech/Models/SayScript";
import {
  NEW_WHITEBOARD_TOOL,
  PRESENTATION_LIMITS,
  SAY_CUT_SHORT,
  SAY_EMOTIONS,
  SAY_LANGUAGES,
  SAY_SOUNDS,
  SHOWING_TOOL_PREFIX,
  STOP_LISTENING_TOOL,
  WHITEBOARD_GRID,
} from "../../Config/PresentationToolConfig";
import type { DroppyBoundTool } from "../../Interfaces/DroppyBoundTool";
import type { ConversationNotes } from "../../Models/ConversationNotes";
import type { DroppyToolOutcome } from "../../Types/DroppyToolOutcome";
import { AgentToolValidation } from "../AgentToolValidation";

import { PresentationToolChecks } from "./PresentationToolChecks";
import { WhiteboardActionToolSet } from "./WhiteboardActionToolSet";
import { WhiteboardAreaNotation } from "./WhiteboardAreaNotation";
import { WhiteboardBlockToolSet } from "./WhiteboardBlockToolSet";
import { WhiteboardFileToolSet } from "./WhiteboardFileToolSet";

/**
 * A choice is never waited on: the user's pick arrives as the next message. Added by the chat runner (they need the chat's whiteboard), never `AgentToolSetFactory`.
 */
export class PresentationToolSet
{
  /** `notes`: the whiteboard as it is now, which the tools on shown blocks check against. */
  static create(notes: ConversationNotes | null = null): readonly DroppyBoundTool[]
  {
    const tools = [
      PresentationToolSet.say(),
      PresentationToolSet.showChoices(),
      PresentationToolSet.showMarkdown(),
      PresentationToolSet.showHtml(),
      PresentationToolSet.showSvg(),
      PresentationToolSet.showImage(),
      ...WhiteboardFileToolSet.create(),
      ...WhiteboardBlockToolSet.create(notes),
      ...WhiteboardActionToolSet.create(),
      PresentationToolSet.newWhiteboard(),
      PresentationToolSet.stopListening(),
    ];

    return notes === null ? tools : tools.map((tool) => tool.name.startsWith(SHOWING_TOOL_PREFIX) ? PresentationToolSet.told(tool, notes) : tool);
  }

  /** A thing shown while the user does not look at the whiteboard stays shown; its result says they did not see it. */
  private static told(tool: DroppyBoundTool, notes: ConversationNotes): DroppyBoundTool
  {
    return {
      ...tool,
      handle: async (input, context): Promise<DroppyToolOutcome> => {
        const outcome = await tool.handle(input, context);
        const unseen = outcome.ok ? await notes.unseenWhiteboard() : null;

        return outcome.ok && unseen !== null ? { ...outcome, summary: `${outcome.summary ?? ""} ${unseen}`.trim() } : outcome;
      },
    };
  }

  private static newWhiteboard(): DroppyBoundTool
  {
    return PresentationToolSet.bind(
      AgentToolValidation.defineReadTool({
        name: NEW_WHITEBOARD_TOOL,
        description:
          "Start a clean whiteboard; what is on it now goes to the History, where the user can open it again. Call it before your show_* calls when the subject changes or the whiteboard is crowded. Do not call it to add to what is shown or to change one thing on it.",
        inputSchema: AgentToolValidation.objectSchema({
          title: { type: "string", description: "Optional: a few words naming the new whiteboard in the History." },
        }, []),
        validateFields: (input) => input["title"] === undefined ? null : PresentationToolChecks.text(input["title"], "title", 120),
      }),
      "A clean whiteboard. Show what belongs on it now with show_*; if it should stay empty, reply with nothing.",
    );
  }

  private static stopListening(): DroppyBoundTool
  {
    return PresentationToolSet.bind(
      AgentToolValidation.defineReadTool({
        name: STOP_LISTENING_TOOL,
        description:
          "End voice input: the microphone closes once you have finished speaking and stays closed until the user turns it on again. Call it when the user asks you to stop listening, to turn the microphone off or to go on in writing, when they tell you to stop, and when they close the conversation with nothing left to do (goodbye, that's all, enough, never mind); say one short sentence (a confirmation or a goodbye) in the same step. Not after an ordinary answer or a plain thanks.",
        inputSchema: AgentToolValidation.objectSchema({}, []),
        validateFields: () => null,
      }),
      "The microphone closes after your words. The user can type, or turn it on again.",
    );
  }

  private static say(): DroppyBoundTool
  {
    // The feelings are named in the description once; each key only says it holds words.
    const feelings = Object.fromEntries(SAY_EMOTIONS.map((emotion) => [emotion, { type: "string" }]));
    const sounds = SAY_SOUNDS.map((sound) => `[${sound}]`).join(", ");
    const languages = SAY_LANGUAGES.join(", ");

    const tool = PresentationToolSet.bind(
      AgentToolValidation.defineReadTool({
        name: "say",
        description:
          `Speak to the user; the only way your words reach them. Read aloud and shown word by word; your face shows each line's feeling. lines: in order, each {feeling: words, lang: code}, e.g. [{"happy": "Hi!", "lang": "en"}, {"curious": "What are we doing?", "lang": "en"}]; a new line when the feeling or the language changes. Feelings: happy (warm, greeting), excited (delight, praise), curious (asking), surprised, thoughtful (explaining something hard), sorry (sympathy, a mistake), playful (joke, teasing), angry (indignation, a firm no), furious (rage, shouting), annoyed, disgusted (gross, cringe), sick (ill, weak), scared, bored, confused (lost, a puzzling result), embarrassed (your own slip), proud (a job done well), nauseous (queasy), sly (a trick, a hint), mocking (sarcasm), sad (bad news, a loss), crying (heartbreak), worried (concern, a risk), loving (affection, thanks), laughing (something funny), sleepy (tired, late), determined (let's do this), relieved (it worked after all), neutral. Nothing worth words? Only feel: the feeling shows on your face, nothing is said or captioned. lang is the language the words are read in, on every line: a phrase in another language (quoted, practised, pronounced) is a line of its own with its own lang, [{"neutral": "In German it is", "lang": "en"}, {"happy": "Freut mich", "lang": "de"}]; names, titles and abbreviations stay in their line. Languages: ${languages}. Plain speech: no Markdown, lists, code, URLs, emoji or whiteboard directions. Sounds go inside the words where a person would make them: ${sounds}. At most ${PRESENTATION_LIMITS.sayChars} characters per call, so the user can answer soon; what is past it is not heard.`,
        inputSchema: AgentToolValidation.objectSchema({
          lines: {
            type: "array",
            minItems: 1,
            description: "What you say, in order: each item one feeling and the words said with it.",
            // A feeling the list does not name is read as its nearest, never refused: the words were heard while they streamed, and
            // a refusal would only make the agent say them again.
            items: {
              type: "object",
              additionalProperties: { type: "string" },
              minProperties: 1,
              properties: { ...feelings, lang: { type: "string", description: "The language code the words are read in." } },
            },
          },
          text: { type: "string", description: "Instead of lines: plain words with no particular feeling." },
          lang: { type: "string", description: "With text: the language code the words are read in." },
          feel: { type: "string", description: "Instead of words: one of the feelings, shown on your face without a word." },
        }, []),
        validateFields: (input) => PresentationToolChecks.say(input),
      }),
      "Said.",
    );

    // Too long: heard up to the limit at a sentence's end; the agent is told, so it keeps the next one short.
    return {
      ...tool,
      handle: async (input, context) => {
        const outcome = await tool.handle(input, context);

        if (outcome.ok && SayScript.text(input).length === 0) {
          return { ...outcome, summary: "Your face shows it." };
        }

        if (!outcome.ok || SayScript.text(input).length <= PRESENTATION_LIMITS.sayChars) {
          return outcome;
        }

        return { ...outcome, summary: SAY_CUT_SHORT };
      },
    };
  }

  private static showChoices(): DroppyBoundTool
  {
    return PresentationToolSet.bind(
      AgentToolValidation.defineReadTool({
        name: "show_choices",
        description:
          "Show the user a few answers to pick from as cards (a quiz, a poll, a next step), each with a picture or your own drawing when that helps. Do not wait for the pick: say the question too, end your turn, and the user's pick — clicked, typed or spoken — arrives as their next message.",
        inputSchema: AgentToolValidation.objectSchema({
          area: PresentationToolChecks.areaSchema(),
          question: { type: "string", description: "The question, one short line." },
          options: {
            type: "array",
            minItems: 2,
            maxItems: PRESENTATION_LIMITS.choices,
            items: {
              type: "object",
              additionalProperties: false,
              required: ["label"],
              properties: {
                label: { type: "string", description: "The answer, a few words." },
                description: { type: "string", description: "Optional: one sentence under it." },
                image: { type: "string", description: "Optional: a picture for this answer, as an https link to an image (a photo, a flag); give every answer one or none." },
                svg: { type: "string", description: "Optional: your own small drawing for this answer instead of an image — a standalone <svg> with a viewBox (a shape, a graph, a symbol)." },
              },
            },
          },
          multiple: { type: "boolean", description: "True when more than one may be picked." },
        }, ["question", "options"]),
        validateFields: (input) => PresentationToolChecks.area(input) ?? PresentationToolChecks.choices(input),
      }),
      "Shown; the user's pick comes as their next message.",
    );
  }

  private static showMarkdown(): DroppyBoundTool
  {
    return PresentationToolSet.bind(
      AgentToolValidation.defineReadTool({
        name: "show_markdown",
        description:
          "Show text on the whiteboard: notes, a summary, a table, a formula or code (GitHub Markdown). Keep it to what the user should see while you talk; do not read it aloud word for word.",
        inputSchema: AgentToolValidation.objectSchema({
          area: PresentationToolChecks.areaSchema(),
          title: { type: "string", description: "Optional short heading." },
          markdown: { type: "string", description: "The content, GitHub-flavoured Markdown." },
        }, ["markdown"]),
        validateFields: (input) => PresentationToolChecks.area(input) ?? PresentationToolChecks.text(input["markdown"], "markdown", PRESENTATION_LIMITS.documentChars),
      }),
      "Shown on the whiteboard. Say a sentence about it with say if you have not yet.",
    );
  }

  private static showHtml(): DroppyBoundTool
  {
    return PresentationToolSet.bind(
      AgentToolValidation.defineReadTool({
        name: "show_html",
        description:
          "Show something interactive or visual on the whiteboard: a chart, a diagram, an animation, a small simulator or exercise. Write a complete HTML document; its own <style> and <script> run in a sandboxed frame without network access to Droppy, and libraries may be loaded from a CDN (for example Chart.js or Mermaid). It fills its part of the whiteboard, whose size you do not know: make html and body 100% high and lay it out to fit (a chart's container needs a height, such as 100%; a chart in a container without one draws nothing).",
        inputSchema: AgentToolValidation.objectSchema({
          area: PresentationToolChecks.areaSchema(),
          title: { type: "string", description: "Optional short heading." },
          html: { type: "string", description: "A complete HTML document." },
        }, ["html"]),
        validateFields: (input) => PresentationToolChecks.area(input) ?? PresentationToolChecks.text(input["html"], "html", PRESENTATION_LIMITS.documentChars),
      }),
      "Shown on the whiteboard. Say a sentence about it with say if you have not yet.",
    );
  }

  private static showSvg(): DroppyBoundTool
  {
    return PresentationToolSet.bind(
      AgentToolValidation.defineReadTool({
        name: "show_svg",
        description:
          "Show a drawing on the whiteboard: a scheme, a diagram, an illustration, as one standalone <svg> with a viewBox (it may be animated with SMIL or CSS). It is scaled down to fit its area whole, so draw for the area's shape: one column is narrow (a quarter of the whiteboard), so a scheme with labels takes two columns or more, and a wide area wants a wide viewBox. It lies on white paper unless its first shape is a rect over the whole viewBox: that rect's fill is the paper.",
        inputSchema: AgentToolValidation.objectSchema({
          area: PresentationToolChecks.areaSchema(),
          title: { type: "string", description: "Optional short heading." },
          svg: { type: "string", description: "A standalone <svg> element with a viewBox." },
        }, ["svg"]),
        validateFields: (input) => {
          const problem = PresentationToolChecks.area(input) ?? PresentationToolChecks.text(input["svg"], "svg", PRESENTATION_LIMITS.documentChars);

          return problem ?? (String(input["svg"]).includes("<svg") ? null : "svg must contain an <svg> element");
        },
      }),
      "Shown on the whiteboard. Say a sentence about it with say if you have not yet.",
    );
  }

  private static showImage(): DroppyBoundTool
  {
    return PresentationToolSet.bind(
      AgentToolValidation.defineReadTool({
        name: "show_image",
        description:
          'Show a real picture on the whiteboard: a photo, a painting, a map, a famous diagram. Give query — a few words naming it, best in English ("Eiffel Tower", "Mona Lisa", "map of Europe 1914") — and Droppy finds it on Wikimedia Commons; give url only when you have an exact image link from a tool result (links you remember usually do not exist). It fills its part of the whiteboard, whole and uncropped.',
        inputSchema: AgentToolValidation.objectSchema({
          area: PresentationToolChecks.areaSchema(),
          query: { type: "string", description: "Words naming the picture to find, best in English." },
          url: { type: "string", description: "Optional: an exact http(s) link straight to the image, from a tool result." },
          title: { type: "string", description: "Optional short heading." },
          caption: { type: "string", description: "Optional: one line under it (what it shows, where it is from)." },
        }, []),
        validateFields: (input) => PresentationToolChecks.area(input) ?? PresentationToolChecks.picture(input),
      }),
      "Shown on the whiteboard. Say a sentence about it with say if you have not yet.",
    );
  }

  /** Refused once the conversation moved on; answers where the thing landed on the grid. */
  static bind(definition: Omit<DroppyBoundTool, "handle">, summary: string): DroppyBoundTool
  {
    return {
      ...definition,
      handle: (input, context): Promise<DroppyToolOutcome> => {
        if (!context.isCurrent()) {
          return Promise.resolve({ ok: false, error: "the conversation moved on; nothing was shown" });
        }

        const area = WhiteboardAreaNotation.parse(input["area"]);
        const cells = area === null ? null : `${WhiteboardAreaNotation.format(area)} of the ${WHITEBOARD_GRID.columns}×${WHITEBOARD_GRID.rows} whiteboard`;

        return Promise.resolve({ ok: true, summary: cells === null ? summary : `${summary} It takes ${cells}; what was shown there before is replaced.` });
      },
    };
  }
}
