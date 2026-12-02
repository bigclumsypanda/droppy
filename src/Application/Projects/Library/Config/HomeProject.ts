import type { DocumentAgentRuntimeKind } from "@/Application/Agents/Types/DocumentAgentRuntimeKind";

/** The chats with no project, working in the user's home directory. */
export const HOME_PROJECT_ID = "home";

/** Droppy's own agent's chats and ACP mode's are kept apart. */
export const HOME_PROJECT_IDS: Readonly<Record<DocumentAgentRuntimeKind, string>> = { pi: HOME_PROJECT_ID, acp: "home-acp" };
