import type { DesktopPort } from "@/Application/Ports/Interfaces/DesktopPort";
import type { DesktopClipboard } from "@/Application/Ports/Types/DesktopClipboard";

import { CLIPBOARD_TOOL } from "../../Config/AgentToolNames";
import type { DroppyBoundTool } from "../../Interfaces/DroppyBoundTool";
import type { DroppyToolOutcome } from "../../Types/DroppyToolOutcome";
import { AgentToolValidation } from "../AgentToolValidation";

/** Touches no window, so it starts no control session. What a password manager marks as private is not read. */
export class ClipboardTool
{
  /** Characters told at a time; `from` reads on. */
  private static readonly CHARS = 20_000;

  static create(port: DesktopPort): DroppyBoundTool
  {
    return {
      ...AgentToolValidation.defineTool({
        name: CLIPBOARD_TOOL,
        description:
          "The user's clipboard. do: read (default) tells what is copied: text, a picture (seen), or files (their paths); from: the character to read on from in a long text. do: write puts text, or files (their paths, as copying them in the file manager does), on the clipboard in place of what was there, for the user or a program to paste (ctrl+v with screen_keys). Something a password manager copied is not read.",
        inputSchema: AgentToolValidation.objectSchema({
          do: { type: "string", enum: ["read", "write"] },
          text: { type: "string" },
          files: { type: "array", items: { type: "string" }, minItems: 1 },
          from: { type: "integer", minimum: 0 },
        }, []),
        validateFields: (input) => {
          if (input["do"] !== "write") {
            return null;
          }

          return (typeof input["text"] === "string") !== Array.isArray(input["files"]) ? null : "write takes text or files, one of them";
        },
      }),
      handle: async (input, context) => {
        if (!context.isCurrent()) {
          return { ok: false, error: "the conversation moved on; nothing was done" };
        }

        try {
          if (input["do"] === "write") {
            return await ClipboardTool.write(port, input);
          }

          return ClipboardTool.told(await port.desktopClipboardRead(), typeof input["from"] === "number" ? input["from"] : 0);
        } catch (error) {
          return { ok: false, error: error instanceof Error ? error.message : String(error) };
        }
      },
    };
  }

  private static async write(port: DesktopPort, input: Readonly<Record<string, unknown>>): Promise<DroppyToolOutcome>
  {
    if (typeof input["text"] === "string") {
      await port.desktopClipboardWrite({ text: input["text"] });

      return { ok: true, summary: `Put ${input["text"].length} characters of text on the clipboard.` };
    }

    const files = (input["files"] as readonly unknown[]).map(String);
    await port.desktopClipboardWrite({ files });

    return { ok: true, summary: `Put ${files.length} file${files.length === 1 ? "" : "s"} on the clipboard: ${files.join(", ")}.` };
  }

  private static told(held: DesktopClipboard, from: number): DroppyToolOutcome
  {
    switch (held.kind) {
      case "text": {
        const part = held.text.slice(from, from + ClipboardTool.CHARS);
        const rest = held.text.length - from - part.length;
        const more = rest > 0 ? `\n(${rest} more characters; read on with from: ${from + part.length})` : "";

        return { ok: true, summary: `Text on the clipboard (${held.text.length} characters${from > 0 ? `, from ${from}` : ""}):\n${part}${more}` };
      }

      case "picture":
        return {
          ok: true,
          summary: `A picture is on the clipboard, ${held.originalWidth}×${held.originalHeight} (shown ${held.width}×${held.height}).`,
          data: { image: { mediaType: "image/jpeg", dataBase64: held.data } },
        };
      case "files":
        return { ok: true, summary: `Files on the clipboard (${held.paths.length}):\n${held.paths.join("\n")}` };
      case "concealed":
        return { ok: true, summary: "Something a password manager copied is on the clipboard, marked as private: it is not read. Ask the user to paste it where it is needed." };
      default:
        return { ok: true, summary: "The clipboard is empty." };
    }
  }
}
