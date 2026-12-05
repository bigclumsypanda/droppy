import { SAY_TOOL } from "@/Application/Agents/Config/PresentationToolConfig";
import { TALKING_TOOL_NAMES, WORK_UNHEARD } from "@/Application/Agents/Config/TurnContinuationConfig";
import type { DroppyAgentEvent } from "@/Application/Agents/Types/DroppyAgentEvent";

export class WorkTurn
{
  private working = false;
  private said = false;

  heard(event: DroppyAgentEvent): void
  {
    if (event.type !== "tool-requested") {
      return;
    }

    if (event.toolName === SAY_TOOL) {
      this.said = true;

      return;
    }

    if (!TALKING_TOOL_NAMES.has(event.toolName)) {
      this.working = true;
      this.said = false;
    }
  }

  readonly unheard = (): string | null => (this.working && !this.said ? WORK_UNHEARD : null);
}
