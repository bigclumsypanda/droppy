import { DIRECTIVE_PATTERN } from "./Config/MentionDirectivePatterns";
import type { MentionDirective } from "./Interfaces/MentionDirective";
import type { MentionDirectiveMatch } from "./Interfaces/MentionDirectiveMatch";

/**
 * assistant-ui's directive shape `:type[label]{name=id}`. Identity is always the id inside `{name=id}`; the label is
 * never parsed for identity, so renames never break old mentions.
 */
export class MentionDirectiveCodec
{
  static serialize(input: { readonly type: string; readonly label: string; readonly id: string }): string
  {
    const safeLabel = input.label.replace(/[[\]]/g, "");
    const safeId = input.id.replace(/[{}]/g, "");

    return `:${input.type}[${safeLabel}]{name=${safeId}}`;
  }

  /** The single parsing primitive: every splitter goes through it, so the directive shape changes in one place. */
  static matchAll(text: string): readonly MentionDirectiveMatch[]
  {
    const found: MentionDirectiveMatch[] = [];
    const pattern = new RegExp(DIRECTIVE_PATTERN);

    let match: RegExpExecArray | null = pattern.exec(text);

    while (match !== null) {
      const type = match[1] ?? "";
      const label = match[2] ?? "";
      const payload = match[3] ?? "";
      const separator = payload.indexOf("=");
      const name = separator < 0 ? payload : payload.slice(0, separator);
      const id = separator < 0 ? payload : payload.slice(separator + 1);

      if (type.length > 0 && id.length > 0) {
        found.push({ type, label, name, id, start: match.index, length: match[0].length });
      }

      match = pattern.exec(text);
    }

    return found;
  }

  static parseMany(text: string): readonly MentionDirective[]
  {
    return MentionDirectiveCodec.matchAll(text).map(({ type, label, name, id }) => ({ type, label, name, id }));
  }

  /** Keeps the label without the id: `@Mara` for a mention, `[Image #1]` for a type in `bracketed`. */
  static toPlainText(text: string, bracketed: readonly string[] = []): string
  {
    return text.replace(DIRECTIVE_PATTERN, (_all, type: string, label: string) => bracketed.includes(type) ? `[${label}]` : `@${label}`);
  }
}
