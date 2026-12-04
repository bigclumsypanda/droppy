import { TALKING_TOOL_NAMES, WORK_NUDGE, WORK_UNHEARD } from "@/Application/Agents/Config/TurnContinuationConfig";
import type { DroppyAgentEvent } from "@/Application/Agents/Types/DroppyAgentEvent";

export class WorkTurn
{
  private working = false;
  private reminded = false;

  /** A tool that does not only talk means it is working. */
  heard(event: DroppyAgentEvent): void
  {
    if (event.type === "tool-requested" && !TALKING_TOOL_NAMES.has(event.toolName)) {
      this.working = true;
      this.reminded = false;
    }
  }

  readonly goesOn = (onlySaid = false): string | null => {
    if (this.reminded || (!this.working && !onlySaid)) {
      return null;
    }

    this.reminded = true;

    return WORK_NUDGE;
  };

  readonly unheard = (): string | null => (this.working && !this.reminded ? WORK_UNHEARD : null);
}
