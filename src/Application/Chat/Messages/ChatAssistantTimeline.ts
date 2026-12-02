import type { AssistantTimelineParts } from "../Interfaces/AssistantTimelineParts";
import type { ChatAssistantBlock } from "../Types/ChatAssistantBlock";

export class ChatAssistantTimeline
{
  /** For a message whose stored blocks are missing or unreadable: reasoning, then tools, then text. */
  static fromParts(input: AssistantTimelineParts): readonly ChatAssistantBlock[]
  {
    const blocks: ChatAssistantBlock[] = [];

    if (input.reasoning.length > 0) {
      blocks.push({ type: "reasoning", id: crypto.randomUUID(), text: input.reasoning });
    }

    for (const tool of input.tools) {
      blocks.push({ type: "tool", id: crypto.randomUUID(), toolCallId: tool.toolCallId });
    }

    if (input.text.length > 0) {
      blocks.push({ type: "text", id: crypto.randomUUID(), text: input.text });
    }

    return blocks;
  }
}
