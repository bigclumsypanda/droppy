import type { DroppyReasoningEffort } from "../../Types/DroppyReasoningEffort";
import type { PiThinkingLevel } from "../Types/PiThinkingLevel";

export class PiThinkingLevelMapper
{
  static fromReasoningEffort(effort: DroppyReasoningEffort | null | undefined): PiThinkingLevel
  {
    if (effort === null || effort === undefined || effort === "none") {
      return "off";
    }

    return effort;
  }

  /** Pi's `off` is Droppy's `none`. */
  static toReasoningEffort(level: PiThinkingLevel): DroppyReasoningEffort
  {
    return level === "off" ? "none" : level;
  }
}
