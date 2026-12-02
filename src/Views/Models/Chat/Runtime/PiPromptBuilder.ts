import type { SystemMessage } from "@earendil-works/pi-ai";

import { AGENT_INQUIRY_HEADING, ASK_QUESTION_GUIDANCE, OFFER_OPTIONS_GUIDANCE } from "@/Application/Agents/Config/AgentInquiryInstructions";
import { CHAT_ATTACHMENT_INSTRUCTIONS, PROJECT_FILE_INSTRUCTIONS } from "@/Application/Agents/Config/AgentInstructions";
import { LOAD_SKILL_TOOL } from "@/Application/Agents/Config/BuiltInSkills";
import type { AgentProjectResources } from "@/Application/Agents/Interfaces/AgentProjectResources";
import type { AgentTurnReplay } from "@/Application/Agents/Interfaces/AgentTurnReplay";
import type { ChatAgentConfig } from "@/Application/Agents/Interfaces/ChatAgentConfig";
import type { PiConversationSystemInput } from "@/Application/Agents/Pi/Interfaces/PiConversationSystemInput";
import { PiReplayThinking } from "@/Application/Agents/Pi/Models/PiReplayThinking";
import type { PiHistoryMessage } from "@/Application/Agents/Pi/Types/PiHistoryMessage";
import type { ChatAssistantMessage } from "@/Application/Chat/Interfaces/ChatAssistantMessage";
import { ATTACHMENT_MENTION_TYPE } from "@/Application/Chat/Mentions/Config/AttachmentMentionConfig";
import type { ChatMessage } from "@/Application/Chat/Types/ChatMessage";
import { MentionDirectiveCodec } from "@/Domain/Mention/MentionDirectiveCodec";
import { PI_SYSTEM_SECTIONS } from "../Config/PiSystemSectionsConfig";
import { AssistantTurnRecord } from "./AssistantTurnRecord";
import { ChatAttachmentPromptNotes } from "./ChatAttachmentPromptNotes";
import type { ProjectPromptOptions } from "./Interfaces/ProjectPromptOptions";
import type { SystemPromptOptions } from "./Interfaces/SystemPromptOptions";
import { PiTurnReplaySelection } from "./PiTurnReplaySelection";

/**
 * Providers cache by prefix and sign reasoning over everything before it, so a conversation is append-only: the
 * instructions go as named sections replaced one by one, earlier whole turns go back exactly as the model saw them, and
 * per-turn values go through `TurnContextBuilder` into the newest user message.
 */
export class PiPromptBuilder
{
  static systemPrompt(config: ChatAgentConfig, resources: AgentProjectResources | null, options: SystemPromptOptions): string
  {
    return Object.values(PiPromptBuilder.systemSections(config, resources, options)).join("\n\n");
  }

  /** A conversation replaces a section by name when it changes. */
  static systemSections(config: ChatAgentConfig, resources: AgentProjectResources | null, options: SystemPromptOptions): Record<string, string>
  {
    return {
      [PI_SYSTEM_SECTIONS.instructions]: config.instructions,
      ...(options.projectFiles === true ? { [PI_SYSTEM_SECTIONS.projectFiles]: PROJECT_FILE_INSTRUCTIONS } : {}),
      ...(options.chatAttachments === true ? { [PI_SYSTEM_SECTIONS.chatAttachments]: CHAT_ATTACHMENT_INSTRUCTIONS } : {}),
      ...PiPromptBuilder.namedProjectSections(resources, options),
      ...(options.inquiries === true ? { [PI_SYSTEM_SECTIONS.inquiry]: [AGENT_INQUIRY_HEADING, ASK_QUESTION_GUIDANCE, OFFER_OPTIONS_GUIDANCE].join("\n") } : {}),
      ...PiPromptBuilder.userSection(options.userInstructions),
    };
  }

  /** Last: they set style and content, not tools or permissions. */
  private static userSection(instructions: string | undefined): Record<string, string>
  {
    const text = instructions?.trim() ?? "";

    return text.length === 0 ? {} : { [PI_SYSTEM_SECTIONS.user]: `# User instructions\n${text}` };
  }

  /**
   * The opening message kept by the turn that first sent it, then every saved system update, in order. A thread saved
   * before opening messages were kept has none and opens again with its next turn.
   */
  static conversationSystem(messages: readonly ChatMessage[]): PiConversationSystemInput["stored"]
  {
    let leading: SystemMessage | null = null;
    const updates: SystemMessage[] = [];

    for (const message of messages) {
      const replay = message.role === "assistant" ? message.replay : null;

      if (replay === null || replay === undefined) {
        continue;
      }

      // Read back from the chat store and checked there.
      leading ??= (replay.leading as SystemMessage | undefined) ?? null;

      if (leading !== null) {
        updates.push(...PiPromptBuilder.systemUpdates(replay) as unknown as SystemMessage[]);
      }
    }

    return { leading, updates };
  }

  /**
   * A turn chosen for replay goes back whole; any other as its system updates and text, an assistant turn with its
   * `<turn-record>` after the text so tool-only, stopped or failed turns stay visible. Reasoning signed while fewer
   * earlier turns went as words is dropped from the oldest end.
   */
  static history(messages: readonly ChatMessage[], replayed: ReadonlySet<string> = new Set()): readonly PiHistoryMessage[]
  {
    const history: PiHistoryMessage[] = [];
    const stale = PiPromptBuilder.staleReasoning(messages, replayed);

    for (const [index, message] of messages.entries()) {
      const next = messages[index + 1];
      const nextReplay = next?.role === "assistant" ? next.replay ?? null : null;

      if (message.role === "user" && next !== undefined && nextReplay !== null && replayed.has(next.id)) {
        history.push({ role: "turn", replay: stale.has(next.id) ? PiReplayThinking.without(nextReplay) : nextReplay });

        continue;
      }

      if (message.role === "assistant" && replayed.has(message.id)) {
        continue;
      }

      if (message.role === "user") {
        history.push(...PiPromptBuilder.systemUpdates(nextReplay).map((update) => ({ role: "system" as const, message: update })));
      }

      // Messages that came in the middle of the answer go back where they came: the answer before them, then theirs.
      if (message.role === "assistant") {
        for (const block of message.blocks) {
          if (block.type === "steered" && block.text.length > 0) {
            const before = PiPromptBuilder.textBefore(message, block.id);

            if (before.length > 0) {
              history.push({ role: "assistant", text: before });
            }

            history.push({ role: "user", text: block.text });
          }
        }
      }

      const text = message.role === "assistant" && message.blocks.some((block) => block.type === "steered") ? PiPromptBuilder.textAfterSteered(message) : PiPromptBuilder.historyText(message);

      if (text.length > 0) {
        history.push({ role: message.role, text });
      }
    }

    return history;
  }

  private static namedProjectSections(resources: AgentProjectResources | null, options: ProjectPromptOptions): Record<string, string>
  {
    const sections: Record<string, string> = {};
    const description = resources?.description.trim() ?? "";
    const instructions = resources?.instructions.trim() ?? "";

    // The workspace's own lines (its folder) and its instructions file come already headed.
    if (description.length > 0) {
      sections[PI_SYSTEM_SECTIONS.about] = description;
    }

    if (instructions.length > 0) {
      sections[PI_SYSTEM_SECTIONS.project] = instructions;
    }

    const skills = resources?.skills ?? [];

    if (skills.length > 0) {
      const catalog = skills.map((skill) => `- ${skill.name}: ${skill.description} (${skill.path ?? `built in: ${LOAD_SKILL_TOOL}`})`).join("\n");

      sections[PI_SYSTEM_SECTIONS.skills] = `# Skills\nWhen a task fits a skill, read its SKILL.md with read_file first (a built-in one with ${LOAD_SKILL_TOOL}) and follow it.\n${catalog}`;
    }

    const experiments = options.experimentInstructions ?? [];

    if (experiments.length > 0) {
      sections[PI_SYSTEM_SECTIONS.experiments] = experiments.join("\n\n");
    }

    return sections;
  }

  private static textBefore(message: ChatAssistantMessage, id: string): string
  {
    const index = message.blocks.findIndex((block) => block.id === id);
    const start = PiPromptBuilder.lastSteered(message.blocks.slice(0, index)) + 1;

    return PiPromptBuilder.blockText(message.blocks.slice(start, index));
  }

  /** With the record of what it did. */
  private static textAfterSteered(message: ChatAssistantMessage): string
  {
    const last = PiPromptBuilder.lastSteered(message.blocks);
    const text = PiPromptBuilder.blockText(message.blocks.slice(last + 1));
    const record = AssistantTurnRecord.describe(message);

    return [text, record ?? ""].filter((part) => part.length > 0).join("\n\n");
  }

  private static lastSteered(blocks: ChatAssistantMessage["blocks"]): number
  {
    let last = -1;

    blocks.forEach((block, index) => {
      if (block.type === "steered") {
        last = index;
      }
    });

    return last;
  }

  private static blockText(blocks: ChatAssistantMessage["blocks"]): string
  {
    const text = blocks.map((block) => (block.type === "text" ? block.text : "")).join("");

    return MentionDirectiveCodec.toPlainText(text, [ATTACHMENT_MENTION_TYPE]).trim();
  }

  private static historyText(message: ChatMessage): string
  {
    if (message.role === "user") {
      const documents = ChatAttachmentPromptNotes.documents(message.text, message.attachments);

      return [ChatAttachmentPromptNotes.compose(message.text, message.attachments), ...documents].filter((part) => part.length > 0).join("\n\n");
    }

    const text = MentionDirectiveCodec.toPlainText(message.text, [ATTACHMENT_MENTION_TYPE]).trim();

    const record = AssistantTurnRecord.describe(message);

    return [text, record ?? ""].filter((part) => part.length > 0).join("\n\n");
  }

  /** Every kept turn up to the newest signed while another number of turns went as words. */
  private static staleReasoning(messages: readonly ChatMessage[], replayed: ReadonlySet<string>): ReadonlySet<string>
  {
    const dropped = PiTurnReplaySelection.dropped(messages, replayed);
    const kept: string[] = [];
    let staleUpTo = -1;

    for (const message of messages) {
      if (message.role !== "assistant" || message.replay === null || message.replay === undefined || !replayed.has(message.id)) {
        continue;
      }

      kept.push(message.id);

      if (!PiReplayThinking.holds(message.replay, dropped)) {
        staleUpTo = kept.length - 1;
      }
    }

    return new Set(kept.slice(0, staleUpTo + 1));
  }

  private static systemUpdates(replay: AgentTurnReplay | null): readonly Readonly<Record<string, unknown>>[]
  {
    return replay?.messages.filter((message) => message["role"] === "system") ?? [];
  }
}
