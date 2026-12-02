import type { TextToolCall } from "../Interfaces/TextToolCall";
import { SayScript } from "./SayScript";

/**
 * Small local models sometimes write a tool call as text: a tag (`<say text="…">`) or a function call
 * (`say(emotion: happy, text: "…")`). The rest is spoken (a `say`'s words in its place) and the calls go to the whiteboard.
 * While streaming, an unclosed call cuts the spoken text at its start, so it only grows (the sentence stream relies on
 * that).
 */
export class TextToolMarkup
{
  private static readonly NAMES = "say|show_[a-z_]+|new_whiteboard|new_screen|stop_listening";
  private static readonly START = new RegExp(`<\\/?(${TextToolMarkup.NAMES})\\b|(?<![\\p{L}\\p{N}_])(${TextToolMarkup.NAMES})\\s*\\(`, "gu");
  private static readonly ATTRIBUTE = /\s*([a-zA-Z_][\w-]*)\s*=\s*"((?:[^"\\]|\\.)*)"/uy;
  private static readonly TAG_END = /\s*\/?>/uy;
  /** `key: "value"`, `"key" => "value"`, `key = word`. */
  private static readonly ARGUMENT = /["']?([\p{L}_][\p{L}\p{N}_]*)["']?\s*(?::|=>|=)\s*(?:"((?:[^"\\]|\\.)*)"|([\p{L}\p{N}_.:-]+))/gu;

  static read(raw: string): { readonly spoken: string; readonly calls: readonly TextToolCall[] }
  {
    const text = TextToolMarkup.withoutRecordEcho(raw);
    const calls: TextToolCall[] = [];
    let spoken = "";
    let cursor = 0;

    TextToolMarkup.START.lastIndex = 0;

    for (let match = TextToolMarkup.START.exec(text); match !== null; match = TextToolMarkup.START.exec(text)) {
      spoken += text.slice(cursor, match.index);
      const closing = match[0].startsWith("</");
      const name = match[1] ?? match[2] ?? "";
      const from = match.index + match[0].length;
      const call = match[1] === undefined ? TextToolMarkup.written(name, text, from) : TextToolMarkup.tag(text, from);

      if (call === null) {
        return { spoken, calls };
      }

      if (!closing) {
        calls.push({ name, args: call.args });
        spoken += name === "say" ? ` ${SayScript.text(call.args)} ` : "";
      }

      cursor = call.end;
      TextToolMarkup.START.lastIndex = call.end;
    }

    return { spoken: spoken + text.slice(cursor), calls };
  }

  /** A model that copies the history's `<turn-record>` format: tags, heading and bookkeeping go, its words stay. */
  private static withoutRecordEcho(text: string): string
  {
    if (!/<\/?turn-record|record of this turn|Said aloud:/iu.test(text)) {
      return text;
    }

    return text
      .replace(/<\/?turn-record>?/giu, " ")
      .replace(/^.*record of this turn.*$/gimu, " ")
      .replace(/^\s*-?\s*Said aloud:\s*"?([^\n]*?)"?\s*$/gimu, "$1")
      .replace(/^\s*-\s*(Shown on the (?:whiteboard|whiteboard)|Read|Changed|Failed):.*$/gimu, " ");
  }

  /** Null while it is not closed yet. */
  private static tag(text: string, from: number): { readonly args: Readonly<Record<string, unknown>>; readonly end: number } | null
  {
    const args: Record<string, unknown> = {};
    let position = from;

    for (;;) {
      TextToolMarkup.ATTRIBUTE.lastIndex = position;
      const attribute = TextToolMarkup.ATTRIBUTE.exec(text);

      if (attribute === null) {
        break;
      }

      args[attribute[1] ?? ""] = TextToolMarkup.value(attribute[2] ?? "");
      position = TextToolMarkup.ATTRIBUTE.lastIndex;
    }

    TextToolMarkup.TAG_END.lastIndex = position;
    const end = TextToolMarkup.TAG_END.exec(text);

    return end === null ? null : { args, end: TextToolMarkup.TAG_END.lastIndex };
  }

  /** Null while it is not closed yet. Arguments are read as JSON where they are, else as `key: "value"` pairs. */
  private static written(name: string, text: string, from: number): { readonly args: Readonly<Record<string, unknown>>; readonly end: number } | null
  {
    let depth = 0;
    let quoted = false;

    for (let index = from; index < text.length; index += 1) {
      const char = text[index];

      if (quoted) {
        index += char === "\\" ? 1 : 0;
        quoted = char !== '"';
        continue;
      }

      if (char === '"') {
        quoted = true;
      } else if (char === "(" || char === "[" || char === "{") {
        depth += 1;
      } else if (char === ")" && depth === 0) {
        return { args: TextToolMarkup.callArguments(name, text.slice(from, index)), end: index + 1 };
      } else if (char === ")" || char === "]" || char === "}") {
        depth -= 1;
      }
    }

    return null;
  }

  private static callArguments(name: string, body: string): Readonly<Record<string, unknown>>
  {
    const whole = TextToolMarkup.value(body.trim());

    if (Array.isArray(whole)) {
      return { lines: whole };
    }

    if (typeof whole === "object" && whole !== null) {
      return whole as Readonly<Record<string, unknown>>;
    }

    const pairs = [...body.matchAll(TextToolMarkup.ARGUMENT)].map((match) => [match[1] ?? "", match[2] === undefined ? match[3] ?? "" : TextToolMarkup.value(match[2])] as const);

    if (name !== "say") {
      return Object.fromEntries(pairs);
    }

    // `text` with the `emotion` named before it, or feeling/words pairs, in order.
    const lines: Record<string, unknown>[] = [];
    let emotion = "neutral";

    for (const [key, value] of pairs) {
      if (key === "emotion" && typeof value === "string") {
        emotion = value;
      } else if (key !== "lines") {
        lines.push({ [key === "text" ? emotion : key]: value });
      }
    }

    const bare = /^\s*"((?:[^"\\]|\\.)*)"\s*$/u.exec(body);

    return lines.length === 0 && bare !== null ? { text: TextToolMarkup.value(bare[1] ?? "") } : { lines };
  }

  /** Unescaped, and JSON where it is a list or an object (choices). */
  private static value(raw: string): unknown
  {
    const value = raw.replace(/\\(["\\])/gu, "$1").replace(/&quot;/gu, '"').replace(/\\n/gu, "\n");

    if (/^\s*[[{]/u.test(value)) {
      try {
        return JSON.parse(value) as unknown;
      } catch {
        return value;
      }
    }

    return value;
  }
}
