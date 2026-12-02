import type { CompanionPoint } from "../Types/CompanionPoint";

import type { CompanionCoatColors } from "./CompanionCoatColors";

import type { CompanionProgramParts } from "./CompanionProgramParts";

export type CompanionUniform = readonly [number, number, number, number];

export interface CompanionFigureUniforms
{
  readonly parts: CompanionProgramParts;
  /** `u_look`: the hat, sparkling eyes, how much wider the view is, a body of water. */
  readonly look: CompanionUniform;
  /** `u_shape`: a tip, the hair, how far a hat is lifted onto the tip, the eyes. */
  readonly shape: CompanionUniform;
  /** `u_wear`: the outfit, what is worn on the face, the eyebrows' lift, the paint. */
  readonly wear: CompanionUniform;
  /** `u_fit`: how high the bare body reaches, where a tuft's side spikes are rooted, a broad top, how much larger the face is drawn. */
  readonly fit: CompanionUniform;
  readonly places: Readonly<Record<string, CompanionPoint>>;
  /** Null for a drop. */
  readonly animal: { readonly blob: CompanionPoint; readonly breed: readonly [number, number, number, number]; readonly coat: CompanionCoatColors } | null;
  /** Multiplies the frame's. */
  readonly stretch: number;
  /** Unstretched and negative: it stands there on the floor. */
  readonly bottom: number;
  /** `COMPANION_VIEW.floor`. */
  readonly floor: number;
  /** At every `COMPANION_SINK.step` radians: a tipped box stands on its corner. */
  readonly sinks: readonly number[];
  /** Added to the frame's ripple. */
  readonly wobble: number;
}
