/**
 * `reasoning` and `text` ids are stable so React keys rows without array position; `tool` blocks reference the flat
 * `ChatToolActivity` by `toolCallId`.
 */
export type ChatAssistantBlock =
  | { readonly type: "reasoning"; readonly id: string; readonly text: string }
  | { readonly type: "text"; readonly id: string; readonly text: string }
  | { readonly type: "tool"; readonly id: string; readonly toolCallId: string }
  /** A message that reached the agent during the turn: the user's words, or news (`notice`). */
  | { readonly type: "steered"; readonly id: string; readonly text: string; readonly notice: boolean };
