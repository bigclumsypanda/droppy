import { TALKING_TOOL_NAMES, WORK_NUDGE, WORK_UNHEARD } from "@/Application/Agents/Config/TurnContinuationConfig";
import type { DroppyAgentEvent } from "@/Application/Agents/Types/DroppyAgentEvent";

/**
 * A step that only speaks ends a plain conversational turn at once (no extra request). Once the turn has worked, such a
 * step is a comment on the work, so the turn goes on and the agent is reminded once; done, it answers with nothing, and
 * a second such step in a row ends the turn. Text only after work went unheard (`unheard`), unless it follows the
 * reminder: the agent had just spoken, so its text is a "done" or its answer again (a model cannot answer with nothing),
 * and told it went unheard it said the whole answer a second time.
 */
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

  readonly goesOn = (): string | null => {
    if (!this.working || this.reminded) {
      return null;
    }

    this.reminded = true;

    return WORK_NUDGE;
  };

  readonly unheard = (): string | null => (this.working && !this.reminded ? WORK_UNHEARD : null);
}
