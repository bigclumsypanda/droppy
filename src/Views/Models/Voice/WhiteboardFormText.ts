import { WhiteboardFormChecks } from "@/Application/Agents/Tools/Presentation/WhiteboardFormChecks";

import { MathDelimiters } from "../Chat/Markdown/MathDelimiters";

/**
 * A blank inside a formula (`$(a+b)^2 = a^2 + [?]$`) closes the formula before the field and opens it again after, so
 * both halves still draw as math.
 */
export class WhiteboardFormText
{
  static pieces(text: string): readonly string[]
  {
    const parts = MathDelimiters.normalize(text).split(WhiteboardFormChecks.BLANK);
    let inMath = false;

    return parts.map((part) => {
      const opened = inMath;
      const dollars = (part.replace(/\$\$/gu, "").match(/(?<!\\)\$/gu) ?? []).length;
      inMath = dollars % 2 === 1 ? !inMath : inMath;

      // Inside a formula no space may stand next to the dollar that opens or closes it.
      const start = opened ? `$${part.trimStart()}` : part;

      return inMath ? `${start.trimEnd()}$` : start;
    }).map((piece) => piece.replace(/^\$\s*\$|\$\s*\$$/gu, ""));
  }
}
