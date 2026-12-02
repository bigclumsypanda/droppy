import { MODEL_HIDDEN_RESULT_KEYS } from "../Config/ToolResultContentRules";
import type { DroppyToolContentBlock } from "../Types/DroppyToolContentBlock";
import type { DroppyToolOutcome } from "../Types/DroppyToolOutcome";

/** One text block (summary plus JSON payload) and, for renders, image blocks: `image`, then `images` in order. */
export class ToolResultContentBuilder
{
  static build(outcome: Extract<DroppyToolOutcome, { ok: true }>): DroppyToolContentBlock[]
  {
    const content: DroppyToolContentBlock[] = [];
    const textParts: string[] = [];
    const images = ToolResultContentBuilder.extractImages(outcome.data);

    if (outcome.summary !== undefined) {
      textParts.push(outcome.summary);
    }

    if (outcome.data !== undefined) {
      const payload = JSON.stringify(ToolResultContentBuilder.modelPayload(outcome.data));

      if (payload !== "{}" || outcome.summary === undefined) {
        textParts.push(payload);
      }
    }

    if (textParts.length > 0) {
      content.push({ type: "text", text: textParts.join("\n") });
    }

    content.push(...images);

    return content;
  }

  private static extractImages(data: unknown): DroppyToolContentBlock[]
  {
    if (typeof data !== "object" || data === null) {
      return [];
    }

    const { image, images } = data as { readonly image?: unknown; readonly images?: unknown };

    const more: readonly unknown[] = Array.isArray(images) ? images : [];

    return [image, ...more].flatMap((candidate: unknown) => {
      const block = ToolResultContentBuilder.imageBlock(candidate);

      return block === null ? [] : [block];
    });
  }

  private static imageBlock(image: unknown): DroppyToolContentBlock | null
  {
    if (typeof image !== "object" || image === null) {
      return null;
    }

    const { mediaType, dataBase64 } = image as { readonly mediaType?: unknown; readonly dataBase64?: unknown };

    if (typeof mediaType !== "string" || typeof dataBase64 !== "string") {
      return null;
    }

    return { type: "image", mimeType: mediaType, data: dataBase64 };
  }

  /** Image bytes travel as a separate block; timing diagnostics are dropped (tokens the model cannot act on). */
  private static modelPayload(data: unknown): unknown
  {
    if (typeof data !== "object" || data === null || Array.isArray(data)) {
      return data;
    }

    const clone: Record<string, unknown> = { ...(data as Record<string, unknown>) };

    for (const key of MODEL_HIDDEN_RESULT_KEYS) {
      delete clone[key];
    }

    return clone;
  }
}
