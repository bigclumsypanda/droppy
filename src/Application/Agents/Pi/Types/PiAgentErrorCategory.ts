/** Mirrors `AgentErrorCategory`, so the provider-error taxonomy and UI keep working. */
export type PiAgentErrorCategory = "configuration" | "authentication" | "network" | "provider" | "context-length-exceeded" | "credits-exhausted" | "cancelled" | "tool" | "internal";
