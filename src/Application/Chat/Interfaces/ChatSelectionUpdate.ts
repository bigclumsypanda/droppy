import type { ReasoningEffort } from "../Types/ReasoningEffort";

/** Both fields live in one session row: written together so two read-modify-writes cannot clobber each other. */
export interface ChatSelectionUpdate
{
  readonly profileId: string | null;
  readonly modelId: string | null;
  readonly reasoningEffort: ReasoningEffort | null;
}
