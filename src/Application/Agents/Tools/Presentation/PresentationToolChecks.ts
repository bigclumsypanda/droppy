import { SayEmotionReader } from "@/Application/Speech/Models/SayEmotionReader";
import { SayScript } from "@/Application/Speech/Models/SayScript";

import { PRESENTATION_LIMITS, SAY_EMOTIONS, WHITEBOARD_GRID } from "../../Config/PresentationToolConfig";
import { WhiteboardAreaNotation } from "./WhiteboardAreaNotation";

/** Each returns the reason for the model, or null. */
export class PresentationToolChecks
{
  static choices(input: Readonly<Record<string, unknown>>): string | null
  {
    const options = input["options"];

    if (!Array.isArray(options) || options.length < 2 || options.length > PRESENTATION_LIMITS.choices) {
      return `options must hold 2 to ${PRESENTATION_LIMITS.choices} answers`;
    }

    for (const option of options as unknown[]) {
      const record = typeof option === "object" && option !== null ? option as Record<string, unknown> : {};

      if (record["image"] !== undefined && !PresentationToolChecks.isWebLink(record["image"])) {
        return "an answer's image must be an http(s) link to a picture";
      }

      if (record["svg"] !== undefined && (typeof record["svg"] !== "string" || !record["svg"].includes("<svg") || record["svg"].length > PRESENTATION_LIMITS.optionSvgChars)) {
        return `an answer's svg must be one <svg> element of at most ${PRESENTATION_LIMITS.optionSvgChars} characters`;
      }
    }

    return PresentationToolChecks.text(input["question"], "question", 300);
  }

  static areaSchema(): Readonly<Record<string, unknown>>
  {
    const last = String.fromCharCode(64 + WHITEBOARD_GRID.columns);

    return {
      type: "string",
      // The grid itself is told once, in the instructions (`VOICE_ROLE_INSTRUCTIONS`).
      description: `Grid cells (A1:${last}${WHITEBOARD_GRID.rows}: the whole whiteboard): free ones add, taken ones replace; none: beside what is shown.`,
    };
  }

  static area(input: Readonly<Record<string, unknown>>): string | null
  {
    const area = input["area"];

    if (area === undefined || area === null || area === "" || WhiteboardAreaNotation.parse(area) !== null) {
      return null;
    }

    return `area must be cells of the ${WHITEBOARD_GRID.columns}×${WHITEBOARD_GRID.rows} whiteboard grid, like ${WhiteboardAreaNotation.whole()} (columns A–${
      String.fromCharCode(64 + WHITEBOARD_GRID.columns)
    }, rows 1–${WHITEBOARD_GRID.rows})`;
  }

  /** Words to find it by or an http(s) link. */
  static picture(input: Readonly<Record<string, unknown>>): string | null
  {
    const query = input["query"];
    const url = input["url"];

    if (url !== undefined && !PresentationToolChecks.isWebLink(url)) {
      return "url must be an http(s) link to an image";
    }

    return url !== undefined || (typeof query === "string" && query.trim().length > 0) ? null : "give query (words naming the picture) or url";
  }

  static isWebLink(value: unknown): boolean
  {
    if (typeof value !== "string") {
      return false;
    }

    try {
      const url = new URL(value);

      return url.protocol === "https:" || url.protocol === "http:";
    } catch {
      return false;
    }
  }

  /**
   * Length is not refused: the words are heard while they stream in, before the call is checked, so a refusal would only
   * make the agent say them again; the voice stops at `PRESENTATION_LIMITS.sayChars` instead.
   */
  static say(input: Readonly<Record<string, unknown>>): string | null
  {
    const said = SayScript.text(input);
    const feel = input["feel"];

    // Words are never refused for a feeling: they were heard already. Only a wordless feeling must be one.
    if (said.length === 0 && feel !== undefined && SayEmotionReader.read(feel) === null) {
      return `feel must be one of: ${SAY_EMOTIONS.join(", ")}`;
    }

    if (said.length === 0 && feel === undefined) {
      return 'say needs words: lines like [{"happy": "Hello!", "lang": "en"}], or text; or only feel to show a feeling without words';
    }

    return null;
  }

  static text(value: unknown, field: string, max: number): string | null
  {
    if (typeof value !== "string" || value.trim().length === 0) {
      return `${field} must be a non-empty string`;
    }

    return value.length > max ? `${field} is longer than ${max} characters; split it` : null;
  }

  static pronunciations(input: Readonly<Record<string, unknown>>): string | null
  {
    const items = input["items"];

    if (!Array.isArray(items) || items.length === 0) {
      return "items must be a non-empty list";
    }

    if (items.length > PRESENTATION_LIMITS.pronunciations) {
      return `at most ${PRESENTATION_LIMITS.pronunciations} phrases`;
    }

    for (const item of items as unknown[]) {
      const text = typeof item === "object" && item !== null ? (item as Record<string, unknown>)["text"] : undefined;

      if (typeof text !== "string" || text.trim().length === 0 || text.length > 400) {
        return "every item needs text: the phrase (up to 400 characters)";
      }
    }

    return null;
  }
}
