export interface CompanionHopFrame
{
  /** Negative while it squashes, so it stays standing. */
  readonly lift: number;
  /** Under 0 squashed, over 0 stretched. */
  readonly stretch: number;
}
