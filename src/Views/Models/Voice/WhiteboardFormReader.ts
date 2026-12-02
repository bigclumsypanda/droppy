import { PRESENTATION_LIMITS } from "@/Application/Agents/Config/PresentationToolConfig";

import type { WhiteboardFormQuestion } from "./Interfaces/WhiteboardFormQuestion";
import { LatexEscapes } from "./LatexEscapes";

/** Its arguments may still be streaming. */
export class WhiteboardFormReader
{
  static questions(value: unknown): readonly WhiteboardFormQuestion[]
  {
    if (!Array.isArray(value)) {
      return [];
    }

    return (value as unknown[]).slice(0, PRESENTATION_LIMITS.formQuestions).flatMap((question) => {
      const record = (question ?? {}) as Readonly<Record<string, unknown>>;
      const text = typeof record["text"] === "string" ? LatexEscapes.repair(record["text"]) : "";

      const listed: readonly unknown[] = Array.isArray(record["options"]) ? record["options"] as unknown[] : [];
      const options = listed.filter((option): option is string => typeof option === "string" && option.trim().length > 0).map((option) => LatexEscapes.repair(option));

      const answer = record["answer"];

      return text.trim().length === 0 ? [] : [{
        text,
        options: options.length >= 2 ? options.slice(0, PRESENTATION_LIMITS.formOptions) : null,
        multiple: record["multiple"] === true,
        answer: typeof answer === "string" || typeof answer === "number" ? String(answer) : null,
      }];
    });
  }
}
