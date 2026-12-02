import type { DroppyBoundTool } from "../../Interfaces/DroppyBoundTool";
import type { ObserverNews } from "../../Interfaces/ObserverNews";
import type { PiAgentTool } from "../../Pi/Types/PiAgentTool";
import type { DroppyToolOutcome } from "../../Types/DroppyToolOutcome";

export interface AcpToolTable
{
  readonly definitions: readonly DroppyBoundTool[];
  call(name: string, input: unknown, toolCallId: string): Promise<DroppyToolOutcome>;
  readonly remote: readonly PiAgentTool[];
  readonly signal: AbortSignal;
  /** `pictured`: the call brought a picture itself. */
  readonly observe?: (toolName: string, pictured: boolean) => Promise<ObserverNews | null>;
}
