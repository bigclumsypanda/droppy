/** Tile widths and the gap between them, in rem: never narrower than `min`, never wider than `max`. */
export const CHOICE_TILE_SIZES = {
  default: { min: 5.75, max: 10, gap: 0.375 },
  /** A sign beside a word, for the chat's side panel: two to a row there. */
  compact: { min: 6.5, max: 9, gap: 0.25 },
} as const;
