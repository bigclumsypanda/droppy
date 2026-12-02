import type { DroppyAgentEvent } from "./DroppyAgentEvent";

export type AgentTurnSignal = { readonly kind: "started"; readonly chatId: string } | { readonly kind: "event"; readonly chatId: string; readonly event: DroppyAgentEvent } | {
  readonly kind: "ended";
  readonly chatId: string;
  readonly failed: boolean;
};
