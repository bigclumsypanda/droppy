/** sRGB, 0..1 each. */
export type CompanionColor = readonly [number, number, number];

export interface CompanionPalette
{
  readonly core: CompanionColor;
  readonly flow: CompanionColor;
  readonly glow: CompanionColor;
}
