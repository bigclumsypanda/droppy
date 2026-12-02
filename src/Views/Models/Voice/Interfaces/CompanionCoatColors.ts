import type { CompanionColor } from "./CompanionPalette";

export interface CompanionCoatColors
{
  readonly fur: CompanionColor;
  readonly mark: CompanionColor;
  readonly pale: CompanionColor;
  readonly patch: CompanionColor;
  readonly skin: CompanionColor;
  readonly iris: CompanionColor;
  readonly pattern: readonly [number, number, number, number];
}
