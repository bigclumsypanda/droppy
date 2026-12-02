import { COMPANION_FRAGMENT_BODY } from "./Config/CompanionShaders";
import type { CompanionProgramParts } from "./Interfaces/CompanionProgramParts";

/**
 * Body, hat, hairstyle and outfit are compiled in (`BODY`, `HAT`, `HAIR`, `OUTFIT`), not chosen by a uniform: a program
 * is as small as what one look wears, and looks wearing the same things share it whatever their color or face.
 */
export class CompanionShaderSource
{
  static key(parts: CompanionProgramParts): string
  {
    return `${parts.body}.${parts.hat}.${parts.hair}.${parts.outfit}`;
  }

  static fragment(parts: CompanionProgramParts): string
  {
    const defines = [
      `FIGURE ${CompanionShaderSource.whole(parts.body)}`,
      `HAT ${CompanionShaderSource.whole(parts.hat)}`,
      `HAIR ${CompanionShaderSource.whole(parts.hair)}`,
      `OUTFIT ${CompanionShaderSource.whole(parts.outfit)}`,
    ];

    return `precision highp float;\n${defines.map((define) => `#define ${define}\n`).join("")}${COMPANION_FRAGMENT_BODY}`;
  }

  /** A hash of the source: pictures drawn with another source are not shown. */
  static version(): string
  {
    let hash = 0x811c9dc5;

    for (let index = 0; index < COMPANION_FRAGMENT_BODY.length; index += 1) {
      hash = Math.imul(hash ^ COMPANION_FRAGMENT_BODY.charCodeAt(index), 0x01000193);
    }

    return (hash >>> 0).toString(36);
  }

  /** Only a wardrobe code, never text, reaches the source. */
  private static whole(code: number): number
  {
    return Number.isInteger(code) && code >= 0 ? code : 0;
  }
}
