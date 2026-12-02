/**
 * Models write `\( … \)` and `\[ … \]` as often as dollars; both become `$ … $` and `$$ … $$`. Code spans and fences are
 * left alone.
 */
export class MathDelimiters
{
  private static readonly CODE = /(```[\s\S]*?```|`[^`\n]*`)/u;

  static normalize(text: string): string
  {
    if (!text.includes("\\(") && !text.includes("\\[")) {
      return text;
    }

    return text
      .split(MathDelimiters.CODE)
      .map((part, index) =>
        index % 2 === 1 ? part : part
          .replace(/\\\[([\s\S]+?)\\\]/gu, (_whole, formula: string) => `$$${formula}$$`)
          .replace(/\\\(([\s\S]+?)\\\)/gu, (_whole, formula: string) => `$${formula.trim()}$`)
      )
      .join("");
  }
}
