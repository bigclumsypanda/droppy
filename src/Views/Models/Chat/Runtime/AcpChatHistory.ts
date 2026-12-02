import { SAY_TOOL } from "@/Application/Agents/Config/PresentationToolConfig";
import type { ChatAssistantMessage } from "@/Application/Chat/Interfaces/ChatAssistantMessage";
import type { ChatMessage } from "@/Application/Chat/Types/ChatMessage";

/**
 * Sent once with a new ACP session's first prompt when the chat talked before (under Droppy's own agent, or before a
 * restart): the user's words and Droppy's spoken answers, the newest kept when it is long.
 */
export class AcpChatHistory
{
  private static readonly CHARS = 12_000;

  /** null for a chat with nothing before. */
  static recap(history: readonly ChatMessage[]): string | null
  {
    const lines = history.flatMap((message) => (message.role === "user" ? [`User: ${message.text.trim()}`] : [...AcpChatHistory.answer(message), ...AcpChatHistory.steered(message)])).filter((line) =>
      line.length > 0
    );

    if (lines.length === 0) {
      return null;
    }

    const told = lines.join("\n");
    const kept = told.length > AcpChatHistory.CHARS ? `…${told.slice(-AcpChatHistory.CHARS)}` : told;

    return `[Earlier in this chat, before this session; go on from it]\n${kept}`;
  }

  private static steered(message: ChatAssistantMessage): readonly string[]
  {
    return message.blocks.flatMap((block) => (block.type === "steered" ? [block.notice ? block.text : `User: ${block.text.trim()}`] : []));
  }

  /** Its spoken lines, else the answer's text. */
  private static answer(message: ChatAssistantMessage): readonly string[]
  {
    const said = message.tools.filter((tool) => tool.toolName === SAY_TOOL).map((tool) => AcpChatHistory.spoken(tool.input ?? null)).filter((line) => line.length > 0);

    if (said.length > 0) {
      return said.map((line) => `You said: ${line}`);
    }

    return message.text.trim().length > 0 ? [`You wrote: ${message.text.trim()}`] : [];
  }

  /** `text`, or its `lines`' values. */
  private static spoken(input: string | null): string
  {
    if (input === null) {
      return "";
    }

    try {
      const parsed = JSON.parse(input) as { readonly text?: unknown; readonly lines?: unknown };

      if (typeof parsed.text === "string") {
        return parsed.text;
      }

      if (Array.isArray(parsed.lines)) {
        return parsed.lines.flatMap((line: unknown) => (typeof line === "object" && line !== null ? Object.values(line).filter((value) => typeof value === "string") : [])).join(" ");
      }
    } catch {
      // Bounded inputs may be cut: what was said is then left out.
    }

    return "";
  }
}
