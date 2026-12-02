import type { AgentTurnReplay } from "../../Interfaces/AgentTurnReplay";

/**
 * A message as its words, a whole earlier turn as the model saw it, or the system update a turn kept only as its words
 * opened with.
 */
export type PiHistoryMessage = { readonly role: "user" | "assistant"; readonly text: string } | { readonly role: "turn"; readonly replay: AgentTurnReplay } | {
  readonly role: "system";
  readonly message: Readonly<Record<string, unknown>>;
};
