import { WhiteboardFormChecks } from "@/Application/Agents/Tools/Presentation/WhiteboardFormChecks";

import type { WhiteboardFormQuestion } from "./Interfaces/WhiteboardFormQuestion";

/**
 * One line per question: a choice as its answer numbers and words, blanks joined with " | ", a free answer on one
 * line, "-" for none; a question the agent gave the answer to is graded on the spot. A reopened chat refills the form
 * from this message.
 *
 *     Form #3 answers:
 *     1. (2) 4 [ok]
 *     2. 4 | 8 [wrong]
 *     3. because both sides stay equal
 */
export class WhiteboardFormAnswers
{
  private static readonly NONE = "-";

  static empty(question: WhiteboardFormQuestion): readonly string[]
  {
    if (question.options !== null) {
      return [];
    }

    return new Array<string>(Math.max(1, WhiteboardFormChecks.blanks(question.text))).fill("");
  }

  static format(number: number, questions: readonly WhiteboardFormQuestion[], answers: readonly (readonly string[])[]): string
  {
    const lines = questions.map((question, index) => {
      const answer = answers[index] ?? [];
      const grade = WhiteboardFormAnswers.grade(question, answer);
      const tag = grade === null ? "" : ` [${grade ? "ok" : "wrong"}]`;

      return `${index + 1}. ${WhiteboardFormAnswers.line(question, answer)}${tag}`;
    });

    return [`Form #${number} answers:`, ...lines].join("\n");
  }

  /** Null when it is not that form's answers. */
  static parse(message: string | null, number: number, questions: readonly WhiteboardFormQuestion[]): readonly (readonly string[])[] | null
  {
    const [header, ...rest] = (message ?? "").split("\n");

    if (header?.trim() !== `Form #${number} answers:`) {
      return null;
    }

    return questions.map((question, index) => {
      const line = rest.find((candidate) => candidate.startsWith(`${index + 1}. `));
      const value = (line ?? "").slice(`${index + 1}. `.length).replace(/ \[(?:ok|wrong)\]$/u, "");

      if (value === WhiteboardFormAnswers.NONE || value.length === 0) {
        return WhiteboardFormAnswers.empty(question);
      }

      if (question.options !== null) {
        return (/^\(([\d,]+)\)/u.exec(value)?.[1] ?? "").split(",").filter((part) => part.length > 0);
      }

      return WhiteboardFormChecks.blanks(question.text) > 0 ? value.split(" | ").map((part) => part === "?" ? "" : part) : [value];
    });
  }

  /** Null when the agent did not say what is right, or for a free answer. */
  static grade(question: WhiteboardFormQuestion, answer: readonly string[]): boolean | null
  {
    if (question.answer === null || answer.every((value) => value.trim().length === 0)) {
      return question.answer === null ? null : false;
    }

    if (question.options !== null) {
      const right = new Set(question.answer.split(/[,\s]+/u).filter((part) => part.length > 0));

      return right.size === answer.length && answer.every((value) => right.has(value));
    }

    if (WhiteboardFormChecks.blanks(question.text) === 0) {
      return null;
    }

    const right = question.answer.split("|").map((value) => WhiteboardFormAnswers.normal(value));

    return right.length === answer.length && answer.every((value, index) => WhiteboardFormAnswers.normal(value) === right[index]);
  }

  private static line(question: WhiteboardFormQuestion, answer: readonly string[]): string
  {
    if (answer.every((value) => value.trim().length === 0)) {
      return WhiteboardFormAnswers.NONE;
    }

    if (question.options !== null) {
      const words = answer.map((value) => question.options?.[Number(value) - 1] ?? "").join("; ");

      return `(${answer.join(",")}) ${WhiteboardFormAnswers.oneLine(words)}`;
    }

    // A blank left empty among filled ones reads "?", so the line keeps its count.
    return answer.map((value) => WhiteboardFormAnswers.oneLine(value).replaceAll("|", "/") || "?").join(" | ");
  }

  private static oneLine(text: string): string
  {
    return text.replace(/\s+/gu, " ").trim();
  }

  /** No case, no spaces, a decimal comma as a point. */
  private static normal(value: string): string
  {
    return value.toLowerCase().replace(/\s+/gu, "").replace(/,/gu, ".").replace(/^\$|\$$/gu, "");
  }
}
