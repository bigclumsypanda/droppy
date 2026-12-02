import type { DocumentAgentTurnRequest } from "./DocumentAgentTurnRequest";

/** The model the turn runs on, as the chat chose it. */
export type SettingsChat = Pick<DocumentAgentTurnRequest, "profileId" | "modelId" | "reasoningEffort">;
