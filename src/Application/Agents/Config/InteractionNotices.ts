/** Each deed is part of a sentence; what the user did in a row is told once, as news, so Droppy answers it, not a request. */
export const INTERACTION_NOTICES = {
  clicked: (times: number): string => `clicked you ${times} times in a row`,
  shaken: "shook you hard while dragging you",
  /** Thirds of the screen: "top left", "middle", "bottom". */
  moved: (from: string, to: string): string => from === to ? `nudged you a little, still at the ${to} of the screen` : `dragged you from the ${from} to the ${to} of the screen`,
  /** Percent of the normal size. */
  resized: (from: number, to: number): string => `made you ${to > from ? "bigger" : "smaller"} (${from}% to ${to}%)`,
  told: (deeds: readonly string[]): string => `[Not a request: the user just ${deeds.join(", then ")}. React to them in a few words.]`,
} as const;
