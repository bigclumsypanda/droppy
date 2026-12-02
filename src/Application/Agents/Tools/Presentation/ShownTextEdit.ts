/**
 * Found as written, else with any run of whitespace standing for any other (models rarely copy line breaks and
 * indentation exactly). Only the first match changes.
 */
export class ShownTextEdit
{
  static locate(text: string, find: string): { readonly start: number; readonly end: number } | null
  {
    if (find.length === 0) {
      return null;
    }

    const exact = text.indexOf(find);

    if (exact >= 0) {
      return { start: exact, end: exact + find.length };
    }

    const words = find.trim().split(/\s+/u).map((word) => word.replace(/[.*+?^${}()|[\]\\]/gu, "\\$&"));

    if (words.length === 0 || words[0] === "") {
      return null;
    }

    const match = new RegExp(words.join("\\s+"), "u").exec(text);

    return match === null ? null : { start: match.index, end: match.index + match[0].length };
  }

  /** Unchanged when `find` is not there. */
  static apply(text: string, find: string, replace: string): string
  {
    const found = ShownTextEdit.locate(text, find);

    return found === null ? text : `${text.slice(0, found.start)}${replace}${text.slice(found.end)}`;
  }
}
