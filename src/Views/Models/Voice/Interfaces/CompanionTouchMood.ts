import type { CompanionHandlingState } from "../Types/CompanionHandlingState";

/** What the hands' face is made of: the state, and how much (0..1) of each mood laid over it (`COMPANION_TOUCH_MOODS`). */
export interface CompanionTouchMood
{
  readonly state: CompanionHandlingState;
  readonly riding: number;
  readonly rushing: number;
  readonly tickled: number;
  readonly flustered: number;
  readonly dizzy: number;
}
