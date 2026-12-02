import type { ChatToolActivity } from "./ChatToolActivity";

export interface AssistantTimelineParts
{
  readonly reasoning: string;
  readonly tools: readonly ChatToolActivity[];
  readonly text: string;
}
