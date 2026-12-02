import { WhiteboardAreaNotation } from "@/Application/Agents/Tools/Presentation/WhiteboardAreaNotation";
import { SpokenLanguageCode } from "@/Application/Speech/Models/SpokenLanguageCode";

import { LatexEscapes } from "./LatexEscapes";
import type { WhiteboardAction } from "./Types/WhiteboardAction";
import type { WhiteboardContent } from "./Types/WhiteboardContent";
import type { WhiteboardItemSeed } from "./Types/WhiteboardItemSeed";
import { WhiteboardFormReader } from "./WhiteboardFormReader";

/** Its arguments may still be streaming. */
export class WhiteboardItemReader
{
  static read(
    tool: string,
    args: Readonly<Record<string, unknown>>,
    place: { readonly id: string; readonly number: number; readonly after: string | null; readonly turn: string; readonly ready: boolean },
  ): WhiteboardItemSeed | null
  {
    const content = WhiteboardItemReader.content(tool, args, place.ready);

    return content === null ? null : { id: place.id, number: place.number, area: WhiteboardAreaNotation.parse(args["area"]), after: place.after, turn: place.turn, ...content };
  }

  /** Its title, or what stands for one. */
  static label(item: WhiteboardContent): string | null
  {
    switch (item.kind) {
      case "choices":
        return item.question.length > 0 ? item.question : null;
      case "markdown":
        return item.title ?? item.markdown.split("\n").map((line) => line.replace(/^[#>*\-\s|]+/u, "").trim()).find((line) => line.length > 0) ?? null;
      case "html":
      case "svg":
        return item.title;
      case "image":
        return item.title ?? item.caption ?? item.query;
      case "media":
        return item.title ?? item.caption ?? item.path;
      case "pronunciation":
        return item.title ?? item.items[0]?.text ?? null;
      case "form":
        return item.title ?? item.questions[0]?.text ?? null;
      case "action":
        return item.title;
    }
  }

  static text(value: unknown): string
  {
    return typeof value === "string" ? value : "";
  }

  static optional(value: unknown): string | null
  {
    return typeof value === "string" && value.trim().length > 0 ? value : null;
  }

  private static content(tool: string, args: Readonly<Record<string, unknown>>, ready: boolean): WhiteboardContent | null
  {
    const raw = WhiteboardItemReader.optional(args["title"]);
    const title = raw === null ? null : LatexEscapes.repair(raw);

    switch (tool) {
      case "show_choices": {
        const options = WhiteboardItemReader.options(args["options"]);

        return options.length === 0 ? null : { kind: "choices", question: WhiteboardItemReader.text(args["question"]), options, multiple: args["multiple"] === true, picked: null };
      }

      case "show_markdown":
        return { kind: "markdown", title, markdown: LatexEscapes.repair(WhiteboardItemReader.text(args["markdown"])) };
      case "show_html":
        return { kind: "html", title, html: WhiteboardItemReader.text(args["html"]), ready };
      case "show_svg":
        return { kind: "svg", title, svg: WhiteboardItemReader.text(args["svg"]), ready };
      case "show_image":
        return { kind: "image", title, url: WhiteboardItemReader.optional(args["url"]), query: WhiteboardItemReader.optional(args["query"]), caption: WhiteboardItemReader.optional(args["caption"]) };
      case "show_file":
        return { kind: "media", title, path: WhiteboardItemReader.text(args["path"]), caption: WhiteboardItemReader.optional(args["caption"]) };

      case "show_form": {
        const questions = WhiteboardFormReader.questions(args["questions"]);

        return questions.length === 0 ? null : { kind: "form", title, intro: WhiteboardItemReader.optional(args["intro"]), questions, marks: null };
      }

      case "show_pronunciation":
        return { kind: "pronunciation", title, items: WhiteboardItemReader.phrases(args["items"]) };
      case "show_action":
        return { kind: "action", title, text: WhiteboardItemReader.optional(args["text"]), action: WhiteboardItemReader.action(args) };
      default:
        return null;
    }
  }

  /** A link only when it is https. */
  private static action(args: Readonly<Record<string, unknown>>): WhiteboardAction | null
  {
    const command = WhiteboardItemReader.optional(args["command"]);
    const url = WhiteboardItemReader.optional(args["url"]);
    const server = WhiteboardItemReader.optional(args["sign_in"]);

    if (command !== null) {
      return { kind: "command", command };
    }

    if (url !== null) {
      return /^https:\/\//iu.test(url) ? { kind: "link", url } : null;
    }

    return server === null ? null : { kind: "sign_in", server: server.trim() };
  }

  private static phrases(value: unknown): readonly { readonly text: string; readonly language: string | null; readonly note: string | null }[]
  {
    if (!Array.isArray(value)) {
      return [];
    }

    return (value as unknown[]).flatMap((item) => {
      const record = (item ?? {}) as Readonly<Record<string, unknown>>;
      const text = WhiteboardItemReader.text(record["text"]).trim();

      return text.length === 0 ? [] : [{ text, language: SpokenLanguageCode.normalize(record["language"]), note: WhiteboardItemReader.optional(record["note"]) }];
    });
  }

  private static options(value: unknown): readonly { readonly label: string; readonly description?: string; readonly image?: string; readonly svg?: string }[]
  {
    if (!Array.isArray(value)) {
      return [];
    }

    return (value as unknown[]).flatMap((option) => {
      const record = (option ?? {}) as Readonly<Record<string, unknown>>;
      const label = WhiteboardItemReader.text(record["label"]);
      const description = WhiteboardItemReader.optional(record["description"]);
      const image = WhiteboardItemReader.optional(record["image"]);
      const svg = WhiteboardItemReader.optional(record["svg"]);

      return label.length === 0 ? [] : [{ label, ...(description === null ? {} : { description }), ...(image === null ? {} : { image }), ...(svg === null ? {} : { svg }) }];
    });
  }
}
