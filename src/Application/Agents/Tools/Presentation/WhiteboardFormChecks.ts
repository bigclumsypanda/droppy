import { PRESENTATION_LIMITS } from "../../Config/PresentationToolConfig";
import { PresentationToolChecks } from "./PresentationToolChecks";

/** Each returns the reason for the model, or null. */
export class WhiteboardFormChecks
{
  /** Where the user fills a question's text in. */
  static readonly BLANK = "[?]";

  static blanks(text: string): number
  {
    return text.split(WhiteboardFormChecks.BLANK).length - 1;
  }

  static form(input: Readonly<Record<string, unknown>>): string | null
  {
    const questions = input["questions"];

    if (!Array.isArray(questions) || questions.length === 0 || questions.length > PRESENTATION_LIMITS.formQuestions) {
      return `questions must hold 1 to ${PRESENTATION_LIMITS.formQuestions} questions`;
    }

    for (const [index, question] of (questions as unknown[]).entries()) {
      const record = typeof question === "object" && question !== null ? question as Readonly<Record<string, unknown>> : {};
      const problem = WhiteboardFormChecks.question(record);

      if (problem !== null) {
        return `question ${index + 1}: ${problem}`;
      }
    }

    return null;
  }

  private static question(record: Readonly<Record<string, unknown>>): string | null
  {
    const problem = PresentationToolChecks.text(record["text"], "text", 1000);

    if (problem !== null) {
      return problem;
    }

    const options = record["options"];

    if (options !== undefined && (!Array.isArray(options) || options.length < 2 || options.length > PRESENTATION_LIMITS.formOptions)) {
      return `options must hold 2 to ${PRESENTATION_LIMITS.formOptions} answers`;
    }

    if (Array.isArray(options) && options.some((option) => typeof option !== "string" || option.trim().length === 0)) {
      return "every option must be a non-empty string";
    }

    return WhiteboardFormChecks.blanks(String(record["text"])) > PRESENTATION_LIMITS.formBlanks ? `at most ${PRESENTATION_LIMITS.formBlanks} [?] blanks` : null;
  }
}
