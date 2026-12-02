import { ShownTextEdit } from "@/Application/Agents/Tools/Presentation/ShownTextEdit";

import type { WhiteboardFormMark } from "./Interfaces/WhiteboardFormMark";
import { LatexEscapes } from "./LatexEscapes";
import type { WhiteboardItemSeed } from "./Types/WhiteboardItemSeed";

/** A change that does not fit the block leaves it as it was. */
export class WhiteboardItemEdits
{
  static apply(item: WhiteboardItemSeed, tool: string, args: Readonly<Record<string, unknown>>): WhiteboardItemSeed
  {
    return tool === "mark_shown" ? WhiteboardItemEdits.mark(item, args) : WhiteboardItemEdits.edit(item, args);
  }

  static texts(item: WhiteboardItemSeed): readonly string[]
  {
    const title = "title" in item && item.title !== null ? [item.title] : [];

    switch (item.kind) {
      case "markdown":
        return [...title, item.markdown];
      case "html":
        return [...title, item.html];
      case "svg":
        return [...title, item.svg];
      case "choices":
        return [item.question, ...item.options.flatMap((option) => [option.label, ...(option.description === undefined ? [] : [option.description])])];
      case "form":
        return [...title, ...(item.intro === null ? [] : [item.intro]), ...item.questions.flatMap((question) => [question.text, ...(question.options ?? [])])];
      case "pronunciation":
        return [...title, ...item.items.map((phrase) => phrase.text)];
      default:
        return title;
    }
  }

  private static edit(item: WhiteboardItemSeed, args: Readonly<Record<string, unknown>>): WhiteboardItemSeed
  {
    const listed: readonly Readonly<Record<string, unknown>>[] = Array.isArray(args["edits"]) ? args["edits"] as Readonly<Record<string, unknown>>[] : [];
    const edits = listed.filter((edit) => typeof edit["find"] === "string" && typeof edit["replace"] === "string");

    const change = (text: string): string => edits.reduce((current, edit) => ShownTextEdit.apply(current, String(edit["find"]), LatexEscapes.repair(String(edit["replace"]))), text);
    const title = typeof args["title"] === "string" ? LatexEscapes.repair(args["title"]) : null;
    const whole = typeof args["text"] === "string" ? LatexEscapes.repair(args["text"]) : null;
    const titled = title !== null && "title" in item ? { ...item, title } : item;

    switch (titled.kind) {
      case "markdown":
        return { ...titled, title: titled.title === null ? null : change(titled.title), markdown: change(whole ?? titled.markdown) };
      case "html":
        return { ...titled, html: change(whole ?? titled.html) };
      case "svg":
        return { ...titled, svg: change(whole ?? titled.svg) };
      case "choices":
        return {
          ...titled,
          question: change(title ?? titled.question),
          options: titled.options.map((option) => ({ ...option, label: change(option.label), ...(option.description === undefined ? {} : { description: change(option.description) }) })),
        };
      case "form":
        return {
          ...titled,
          intro: whole ?? (titled.intro === null ? null : change(titled.intro)),
          questions: titled.questions.map((question) => ({ ...question, text: change(question.text), options: question.options?.map(change) ?? null })),
        };
      default:
        return titled;
    }
  }

  private static mark(item: WhiteboardItemSeed, args: Readonly<Record<string, unknown>>): WhiteboardItemSeed
  {
    if (item.kind === "choices" && Array.isArray(args["picked"])) {
      const picked = (args["picked"] as unknown[]).map(Number).filter((number) => Number.isInteger(number) && number >= 1 && number <= item.options.length);

      return { ...item, picked };
    }

    if (item.kind === "form" && Array.isArray(args["marks"])) {
      const marks: WhiteboardFormMark[] = (args["marks"] as readonly Readonly<Record<string, unknown>>[]).flatMap((mark) => {
        const question = Number(mark["q"]);

        if (!Number.isInteger(question) || question < 1 || question > item.questions.length) {
          return [];
        }

        return [{ question, ok: mark["ok"] === true, note: typeof mark["note"] === "string" && mark["note"].trim().length > 0 ? mark["note"] : null }];
      });

      return { ...item, marks: [...(item.marks ?? []).filter((old) => !marks.some((mark) => mark.question === old.question)), ...marks] };
    }

    return item;
  }
}
