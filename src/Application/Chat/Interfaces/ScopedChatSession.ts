import type { ReasoningEffort } from "../Types/ReasoningEffort";
import type { ChatScope } from "./ChatScope";

export interface ArchivedChatScope
{
  readonly archivedAt: string;
}

/** Identity is the chat id; renames never rewrite scope. Archiving keeps history. */
export interface ScopedChatSession
{
  readonly id: string;
  readonly scope: ChatScope;
  readonly title: string;
  /** An explicit rename; default naming never overrides it. */
  readonly renamed: boolean;
  /** The local title model replaced the first request's own words. */
  readonly titled?: boolean;
  /** Still the sequence label it was made with ("Chat 3"): no request has named it. */
  readonly placeholder?: boolean;
  readonly profileId: string | null;
  readonly modelId: string | null;
  /** Null until chosen; the composer then picks one the model offers. */
  readonly reasoningEffort: ReasoningEffort | null;
  readonly archivedScope: ArchivedChatScope | null;
  readonly createdAt: string;
  readonly updatedAt: string;
}
