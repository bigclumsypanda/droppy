import { NEW_COMMAND } from "@/Application/Agents/Config/PromptCommands";
import type { PromptCommand } from "@/Application/Agents/Interfaces/PromptCommand";
import { PromptCommandExpander } from "@/Application/Agents/Models/PromptCommandExpander";
import type { ChatAsk } from "@/Views/Models/Chat/Navigation/Interfaces/ChatAsk";

import { SKILL_COMMAND_ICON, SLASH_COMMANDS, USER_COMMAND_ICON } from "./Config/SlashCommandConfig";
import type { SlashCommand } from "./Interfaces/SlashCommand";
import type { SlashCommandHost } from "./Interfaces/SlashCommandHost";

/**
 * As opencode has them: prepared prompts are sent as typed and expanded when the turn starts (`PromptCommandExpander`).
 * Droppy's own come first, then the folder's, then the skills.
 */
export class SlashCommands
{
  private readonly host: SlashCommandHost;

  constructor(host: SlashCommandHost)
  {
    this.host = host;
  }

  static offered(own: readonly (Pick<PromptCommand, "name" | "description"> & { readonly skill?: boolean })[]): readonly SlashCommand[]
  {
    return [
      ...SLASH_COMMANDS,
      ...own.map((command): SlashCommand => ({
        name: command.name,
        kind: "prompt",
        icon: command.skill === true ? SKILL_COMMAND_ICON : USER_COMMAND_ICON,
        description: command.description.length > 0 ? command.description : null,
        takesText: true,
      })),
    ];
  }

  /** Only a slash opening the message with a name up to the caret: a slash in a path, a link or mid-sentence is text. */
  static typedAtStart(text: string, cursor: number): { readonly query: string; readonly offset: number; readonly endOffset: number } | null
  {
    const match = /^(\s*)\/([\w-]*)$/u.exec(text.slice(0, cursor));

    return match === null ? null : { query: match[2] ?? "", offset: match[1]?.length ?? 0, endOffset: cursor };
  }

  /** Name starts with it first, then name holds it, then the rest. */
  static ranked<Found extends { readonly id: string }>(found: readonly Found[], query: string): Found[]
  {
    const typed = query.toLowerCase();

    const rank = (id: string): number => {
      if (id.startsWith(typed)) {
        return 0;
      }

      return id.includes(typed) ? 1 : 2;
    };

    return [...found].sort((a, b) => rank(a.id) - rank(b.id));
  }

  newChat(): void
  {
    this.host.newChat();
  }

  /** `/new` opens a new chat (asking its words there); anything else, `/compact` too, goes to the chat as typed. */
  fromBar(ask: ChatAsk): ChatAsk | null
  {
    const parsed = PromptCommandExpander.parse(ask.text);

    if (parsed?.name !== NEW_COMMAND) {
      return ask;
    }

    if (parsed.rest.length > 0) {
      return { ...ask, text: parsed.rest, newChat: true };
    }

    this.host.newChat();

    return null;
  }
}
