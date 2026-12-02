import { WORKSPACE_TOOL_CONFIG } from "../../Config/WorkspaceToolConfig";
import type { DroppyBoundTool } from "../../Interfaces/DroppyBoundTool";
import { AgentToolValidation } from "../AgentToolValidation";
import { MediaPartText } from "./MediaPartText";
import type { WorkspaceToolSupport } from "./WorkspaceToolSupport";

/**
 * A part is as long as the recognizer hears in about twelve seconds, so every call answers soon; each answer says where
 * the next one starts.
 */
export class WorkspaceMediaTool
{
  private readonly support: WorkspaceToolSupport;

  constructor(support: WorkspaceToolSupport)
  {
    this.support = support;
  }

  create(): DroppyBoundTool
  {
    return this.support.bind(
      AgentToolValidation.defineReadTool({
        name: "read_media",
        description: "Listen to an audio file or watch a video (mp3, m4a, wav, flac, ogg, opus, mp4, mov, mkv, webm…), a part at a time. "
          + "You get what is said as timed lines and, for a video, pictures spread across the part on one numbered sheet. "
          + "Each answer gives the file's length, the span it read and where the next part starts: call again with that `from` to go on "
          + "(parts follow each other with no gap and no overlap; a part ends after a phrase, never inside one). "
          + "The lines are speech recognition: a name, number or rare word may be misheard. "
          + "To look closer at a moment, ask a short span (`from`/`to`) with more `frames`. "
          + "`hear: false` gives pictures only, fast, over the whole file. `read_text: true` also reads the words shown on the pictures (slides, captions, code).",
        inputSchema: AgentToolValidation.objectSchema({
          path: { type: "string", description: "Relative to the chat's folder, or absolute." },
          from: { type: "number", minimum: 0, description: "Seconds into the file where the part starts (default 0); the next part's `from` is the last one's end." },
          to: {
            type: "number",
            minimum: 0,
            description: "Seconds where it ends. Leave it out for the default: a part sized to answer in about 12 s, ending after a phrase (the whole file with hear: false).",
          },
          frames: {
            type: "integer",
            minimum: 0,
            maximum: WORKSPACE_TOOL_CONFIG.mediaMaxFrames,
            description: `Pictures across the part for a video (default ${WORKSPACE_TOOL_CONFIG.mediaFrames}, 0 for none).`,
          },
          hear: { type: "boolean", description: "Hear what is said (default true)." },
          read_text: { type: "boolean", description: "Read the words shown on the pictures (default false)." },
        }, ["path"]),
        validateFields: (input) => WorkspaceMediaTool.invalid(input),
      }),
      async (input) => {
        const path = await this.support.path(input["path"]);
        const wantsHearing = input["hear"] !== false;
        const hearing = wantsHearing ? this.support.media?.hearing() ?? null : null;
        const from = typeof input["from"] === "number" ? input["from"] : undefined;
        // `to: 0` means no end given (models send it meaning "to the default end").
        const to = typeof input["to"] === "number" && input["to"] > 0 ? input["to"] : undefined;
        const started = Date.now();

        const part = await this.support.port.readMedia({
          path,
          ...(from === undefined ? {} : { from }),
          ...(to === undefined ? {} : { to }),
          frames: typeof input["frames"] === "number" ? input["frames"] : WORKSPACE_TOOL_CONFIG.mediaFrames,
          ...(hearing === null ? {} : { recognizer: hearing.id, language: hearing.language }),
          readText: input["read_text"] === true,
        });

        const notes = wantsHearing && hearing === null && part.file.sound !== null ? ["nothing was heard: no recognizer is chosen (Settings, Voice, Listening)"] : [];
        const summary = MediaPartText.of(await this.support.shown(path), { ...part, notes: [...part.notes, ...notes] }, Date.now() - started, wantsHearing);

        return {
          ok: true,
          summary,
          ...(part.sheet === null ? {} : { data: { image: { mediaType: "image/jpeg", dataBase64: part.sheet.data } } }),
        };
      },
    );
  }

  private static invalid(input: Readonly<Record<string, unknown>>): string | null
  {
    if (typeof input["path"] !== "string" || input["path"].length === 0) {
      return "path must be a non-empty string";
    }

    const from = input["from"];
    const to = input["to"];

    if (typeof from === "number" && typeof to === "number" && to > 0 && to <= from) {
      return "to must be after from";
    }

    return null;
  }
}
