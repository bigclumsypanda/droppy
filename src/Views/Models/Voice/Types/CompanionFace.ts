import type { CompanionFrame } from "../Interfaces/CompanionFrame";

export type CompanionFace = Pick<
  CompanionFrame,
  "smile" | "joy" | "slant" | "blush" | "round" | "wink" | "lid" | "glare" | "flush" | "queasy" | "pale" | "grimace" | "bare" | "brow" | "raise" | "tears" | "hearts" | "gape"
>;
