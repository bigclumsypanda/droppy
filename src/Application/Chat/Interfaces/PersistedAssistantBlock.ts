export interface PersistedAssistantBlock
{
  readonly type: "reasoning" | "text" | "tool" | "steered";
  readonly id: string;
  readonly text?: string;
  readonly toolCallId?: string;
  readonly notice?: boolean;
}
