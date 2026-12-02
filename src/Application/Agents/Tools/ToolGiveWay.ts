import { GAVE_WAY } from "../Config/ToolLaneConfig";
import type { DroppyToolOutcome } from "../Types/DroppyToolOutcome";

/**
 * A call that gave way answers what it did as done (never a failure the loop guards count), so the turn goes on with
 * the message right after it.
 */
export class ToolGiveWay
{
  static readonly ANSWER: DroppyToolOutcome = { ok: true, summary: GAVE_WAY };

  static outcome(outcome: DroppyToolOutcome, yielded: boolean): DroppyToolOutcome
  {
    if (!yielded) {
      return outcome;
    }

    if (outcome.ok) {
      return { ...outcome, summary: outcome.summary === undefined ? GAVE_WAY : `${GAVE_WAY} ${outcome.summary}` };
    }

    return { ok: true, summary: `${GAVE_WAY} ${outcome.error}` };
  }
}
