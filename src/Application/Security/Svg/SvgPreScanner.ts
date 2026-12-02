import type { PreScanResult } from "@/Application/Security/Svg/Interfaces/PreScanResult";
import type { SvgSanitizeWarning } from "@/Application/Security/Svg/Interfaces/SvgSanitizeWarning";
import type { SvgSanitizeLimits } from "@/Application/Security/Svg/Types/SvgSanitizeLimits";

export class SvgPreScanner
{
  /** Rejects grossly oversized input before the browser parser touches it; exact enforcement happens on the parsed tree. */
  static scanBounds(input: string, limits: SvgSanitizeLimits): PreScanResult
  {
    let depth = 0;
    let elements = 0;
    let index = 0;

    while (index < input.length) {
      const open = input.indexOf("<", index);

      if (open < 0) {
        break;
      }

      if (input.startsWith("<!--", open)) {
        const close = input.indexOf("-->", open);

        if (close < 0) {
          return { error: "unterminated comment" };
        }

        index = close + 3;
        continue;
      }

      if (input.startsWith("<!", open) || input.startsWith("<?", open)) {
        const close = input.indexOf(">", open);

        if (close < 0) {
          return { error: "unterminated declaration" };
        }

        index = close + 1;
        continue;
      }

      const close = input.indexOf(">", open);

      if (close < 0) {
        return { error: "unterminated tag" };
      }

      const tag = input.slice(open, close + 1);

      if (tag.startsWith("</")) {
        depth -= 1;

        if (depth < 0) {
          return { error: "unbalanced closing tag" };
        }
      } else if (!tag.trimEnd().endsWith("/>")) {
        depth += 1;
        elements += 1;

        if (depth > limits.maxDepth) {
          return { error: `nesting exceeds the depth limit (${limits.maxDepth})` };
        }

        if (elements > limits.maxElements) {
          return { error: `element count exceeds the limit (${limits.maxElements})` };
        }
      }

      index = close + 1;
    }

    return {};
  }

  /**
   * From the raw input, so the result carries "removed X" warnings even when DOMPurify strips silently; independent of
   * `DOMPurify.removed`.
   */
  static collectRawActiveWarnings(input: string): SvgSanitizeWarning[]
  {
    const warnings: SvgSanitizeWarning[] = [];

    for (
      const element of [
        "script",
        "foreignObject",
        "style",
        "a",
        "feImage",
        "animate",
        "animateTransform",
        "animateMotion",
        "set",
        "discard",
      ]
    ) {
      const tag = new RegExp(`<\\s*${element}[\\s>/]`, "i");

      if (tag.test(input)) {
        warnings.push({
          code: "element.active",
          message: `removed active element <${element}>`,
        });
      }
    }

    const handler = /\son[a-z]+\s*=/i;

    if (handler.test(input)) {
      warnings.push({ code: "attribute.active", message: "removed event-handler attributes" });
    }

    if (/javascript\s*:/i.test(input)) {
      warnings.push({ code: "attribute.active", message: "removed javascript: reference" });
    }

    return warnings;
  }
}
