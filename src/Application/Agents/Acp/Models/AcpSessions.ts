import type { SessionConfigOption } from "@agentclientprotocol/sdk/unstable";

import type { AcpAgentDefinition } from "../Interfaces/AcpAgentDefinition";
import type { AcpSessionOpening } from "../Interfaces/AcpSessionOpening";
import type { AcpChoiceKind } from "../Types/AcpChoiceKind";
import { AcpChoices } from "./AcpChoices";
import type { AcpConnection } from "./AcpConnection";

/**
 * One session per chat, opened again when the agent's own tools kept out of it or the chat's companion (name and
 * instructions) changed: it takes both only when a session opens. Model and thinking are set in a running session too: the agent changes them between turns.
 */
export class AcpSessions
{
  private readonly agent: AcpAgentDefinition;
  private readonly byChat = new Map<string, { readonly sessionId: string; readonly kept: string; readonly persona: string; choices: AcpChoices }>();

  constructor(agent: AcpAgentDefinition)
  {
    this.agent = agent;
  }

  clear(): void
  {
    this.byChat.clear();
  }

  /** `fresh`: new, it knows nothing of the chat yet. */
  async session(connection: AcpConnection, chat: string, opening: AcpSessionOpening): Promise<{ readonly sessionId: string; readonly fresh: boolean; readonly choices: AcpChoices }>
  {
    const kept = opening.disallowed.join(",");
    const known = this.byChat.get(chat);
    let entry = known !== undefined && known.kept === kept && known.persona === opening.persona ? known : null;
    const fresh = entry === null;

    if (entry === null) {
      const opened = await connection.openSession(opening.cwd, opening.instructions(), this.agent.sessionMeta([...opening.disallowed, ...opening.muted]));

      entry = { sessionId: opened.sessionId, kept, persona: opening.persona, choices: AcpChoices.of(opened.options) };
      this.byChat.set(chat, entry);
    }

    await this.apply(connection, entry, "model", opening.model ?? (fresh ? this.fallbackModel(entry.choices) : null));
    await this.apply(connection, entry, "effort", opening.effort);

    if (fresh) {
      console.info(
        `[droppy] acp ${this.agent.title}: session ${entry.sessionId} on model ${entry.choices.get("model")?.current ?? "(the agent's default)"}${kept.length > 0 ? `, without ${kept}` : ""}`,
      );
    }

    return { sessionId: entry.sessionId, fresh, choices: entry.choices };
  }

  updated(sessionId: string, options: readonly SessionConfigOption[]): void
  {
    for (const entry of this.byChat.values()) {
      if (entry.sessionId === sessionId) {
        entry.choices = AcpChoices.of(options);
      }
    }
  }

  private async apply(connection: AcpConnection, entry: { readonly sessionId: string; choices: AcpChoices }, kind: AcpChoiceKind, value: string | null): Promise<void>
  {
    const wanted = entry.choices.wanted(kind, value);
    const choice = entry.choices.get(kind);

    if (wanted === null || choice === null) {
      return;
    }

    const options = await connection.choose(entry.sessionId, choice.configId, wanted);

    // The agent's own answer wins: another model may bring other options (Claude Code's Haiku 4.5 has no effort).
    entry.choices = options === null ? entry.choices.with(kind, wanted) : AcpChoices.of(options);
  }

  private fallbackModel(choices: AcpChoices): string | null
  {
    const options = choices.get("model")?.options ?? [];

    const wanted = this.agent.model;

    return wanted === null ? null : ((options.find((option) => wanted.test(option.value)) ?? options.find((option) => wanted.test(option.name)))?.value ?? null);
  }
}
