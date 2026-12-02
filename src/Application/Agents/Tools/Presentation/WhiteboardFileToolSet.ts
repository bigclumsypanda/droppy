import { PRESENTATION_LIMITS } from "../../Config/PresentationToolConfig";
import type { DroppyBoundTool } from "../../Interfaces/DroppyBoundTool";
import { AgentToolValidation } from "../AgentToolValidation";
import { PresentationToolChecks } from "./PresentationToolChecks";
import { PresentationToolSet } from "./PresentationToolSet";

export class WhiteboardFileToolSet
{
  static create(): readonly DroppyBoundTool[]
  {
    return [WhiteboardFileToolSet.showFile(), WhiteboardFileToolSet.showPronunciation()];
  }

  private static showFile(): DroppyBoundTool
  {
    return PresentationToolSet.bind(
      AgentToolValidation.defineReadTool({
        name: "show_file",
        description:
          "Show a file on the whiteboard: a picture, audio or video with a player, a PDF, the start of a text file, or any other file by name with an Open button. path: relative to the chat's folder, absolute, or an http(s) link.",
        inputSchema: AgentToolValidation.objectSchema({
          area: PresentationToolChecks.areaSchema(),
          path: { type: "string" },
          title: { type: "string", description: "Optional short heading." },
          caption: { type: "string", description: "Optional: one line under it." },
        }, ["path"]),
        validateFields: (input) => PresentationToolChecks.area(input) ?? PresentationToolChecks.text(input["path"], "path", 2048),
      }),
      "Shown on the whiteboard. Say a sentence about it with say if you have not yet.",
    );
  }

  private static showPronunciation(): DroppyBoundTool
  {
    return PresentationToolSet.bind(
      AgentToolValidation.defineReadTool({
        name: "show_pronunciation",
        description:
          `Show phrases as numbered pronunciation examples, each with a play button that says it in your voice and a clip the user can replay or save. language: a code such as "en" or "ru"; without it the phrase's letters decide. Use it when the user asks how to say something; in your say, the phrase itself (as it is written, not transliterated) is a line of its own with its lang.`,
        inputSchema: AgentToolValidation.objectSchema({
          area: PresentationToolChecks.areaSchema(),
          title: { type: "string" },
          items: {
            type: "array",
            minItems: 1,
            maxItems: PRESENTATION_LIMITS.pronunciations,
            items: {
              type: "object",
              additionalProperties: false,
              required: ["text"],
              properties: {
                text: { type: "string", description: "The phrase, as it is said." },
                language: { type: "string" },
                note: { type: "string", description: "Optional: a translation or a hint (stress, a sound)." },
              },
            },
          },
        }, ["items"]),
        validateFields: (input) => PresentationToolChecks.area(input) ?? PresentationToolChecks.pronunciations(input),
      }),
      "Shown on the whiteboard; the user plays each phrase.",
    );
  }
}
