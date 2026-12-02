import { COMPANION_EXPRESSIONS, COMPANION_FEELING } from "./Config/CompanionExpressionConfig";
import type { CompanionExpression } from "./Interfaces/CompanionExpression";
import type { CompanionFace } from "./Types/CompanionFace";

export class CompanionFeeling
{
  /** 0..1. The mouth's curve and a grimace count for less than the eyes, which a look reads first. */
  static change(from: CompanionExpression, to: CompanionExpression): number
  {
    const apart = (key: Exclude<keyof CompanionExpression, "wink">, weight = 1): number => Math.abs(to[key] - from[key]) * weight;
    const eyes = apart("eyes", 2) + apart("joy") + apart("slant") + apart("lid") + apart("glare") + apart("squint") + apart("brow", 0.6) + apart("raise", 0.6) + apart("hearts");
    const mouth = apart("smile", 0.4) + apart("round") + apart("grimace", 0.6) + apart("bare") + apart("gape");
    // How it holds itself: a raised chin or a bow, and how tall it draws itself (small numbers that read large).
    const bearing = apart("chin", 2) + apart("swell", 4);
    const colors = apart("flush") + apart("queasy") + apart("pale") + apart("tears", 0.5);

    return Math.min(1, (eyes + mouth + bearing + colors) / COMPANION_FEELING.changeFull);
  }

  /**
   * 0..1: how opposed two faces are as ways away from rest. 0 the same way (anger growing into fury), ½ unrelated, 1 the
   * opposite way (anger turning into joy); 0 when either is rest.
   */
  static apart(from: CompanionExpression, to: CompanionExpression): number
  {
    const rest = COMPANION_EXPRESSIONS.neutral;
    let both = 0;
    let fromSize = 0;
    let toSize = 0;

    for (const key of Object.keys(rest) as (keyof CompanionExpression)[]) {
      if (key === "wink") {
        continue;
      }

      const a = from[key] - rest[key];
      const b = to[key] - rest[key];

      both += a * b;
      fromSize += a * a;
      toSize += b * b;
    }

    if (fromSize < 1e-9 || toSize < 1e-9) {
      return 0;
    }

    return (1 - both / Math.sqrt(fromSize * toSize)) / 2;
  }

  /**
   * A spring swings past its target, so what only makes sense between nothing and all of it is held there: lids cannot
   * open past open, teeth cannot unbare.
   */
  static shown(face: CompanionExpression, wink: number): CompanionFace
  {
    const part = (value: number): number => Math.min(1, Math.max(0, value));

    return {
      smile: face.smile,
      joy: part(face.joy),
      slant: face.slant,
      blush: face.blush,
      round: part(face.round),
      wink: Math.max(wink, part(face.squint)),
      lid: part(face.lid),
      glare: part(face.glare),
      flush: face.flush,
      queasy: face.queasy,
      pale: face.pale,
      grimace: face.grimace,
      bare: part(face.bare),
      brow: Math.min(1, Math.max(-1, face.brow)),
      raise: Math.min(1, Math.max(-1, face.raise)),
      tears: part(face.tears),
      hearts: part(face.hearts),
      gape: part(face.gape),
    };
  }
}
