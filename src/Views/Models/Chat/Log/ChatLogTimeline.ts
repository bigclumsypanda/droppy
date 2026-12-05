import type { ThreadMessage } from "@assistant-ui/react";

import { SAY_TOOL } from "@/Application/Agents/Config/PresentationToolConfig";
import type { ChatAssistantMessage } from "@/Application/Chat/Interfaces/ChatAssistantMessage";
import type { ChatToolActivity } from "@/Application/Chat/Interfaces/ChatToolActivity";
import { SayScript } from "@/Application/Speech/Models/SayScript";
import { DocumentChatTranscriptMapper } from "../AssistantUi/Runtime/DocumentChatTranscriptMapper";
import type { ChatLogEntry } from "./Types/ChatLogEntry";
import type { ChatLogItem } from "./Types/ChatLogItem";

export class ChatLogTimeline
{
  static of(messages: readonly ThreadMessage[]): readonly ChatLogEntry[]
  {
    return messages.flatMap((message): ChatLogEntry[] => {
      if (message.role === "user") {
        return [{ kind: "user", message: DocumentChatTranscriptMapper.toPersistedUser(message) }];
      }

      if (message.role !== "assistant") {
        return [];
      }

      const assistant = DocumentChatTranscriptMapper.toPersistedAssistant(message, { documentId: "", chatId: "", profileId: null, modelId: null });

      return [{ kind: "assistant", message: assistant, items: ChatLogTimeline.items(assistant) }];
    });
  }

  static items(message: ChatAssistantMessage): readonly ChatLogItem[]
  {
    const tools = new Map(message.tools.map((tool) => [tool.toolCallId, tool]));
    const items: ChatLogItem[] = [];
    let group: ChatToolActivity[] | null = null;

    for (const [index, block] of message.blocks.entries()) {
      if (block.type !== "tool") {
        group = null;

        if (block.text.trim().length > 0) {
          items.push(block.type === "steered" ? { kind: "steered", id: String(index), text: block.text, notice: block.notice } : { kind: block.type, id: String(index), text: block.text });
        }

        continue;
      }

      const tool = tools.get(block.toolCallId);

      if (tool === undefined) {
        continue;
      }

      if (tool.toolName === SAY_TOOL) {
        group = null;
        items.push({ kind: "say", id: tool.toolCallId, tool, lines: SayScript.read(ChatLogTimeline.input(tool)) });

        continue;
      }

      if (group === null) {
        group = [];
        items.push({ kind: "tools", id: tool.toolCallId, tools: group });
      }

      group.push(tool);
    }

    return items;
  }

  private static input(tool: ChatToolActivity): unknown
  {
    try {
      return JSON.parse(tool.input ?? "{}") as unknown;
    } catch {
      return {};
    }
  }
}
