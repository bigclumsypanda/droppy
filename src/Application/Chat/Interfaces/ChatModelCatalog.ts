import type { ResolvedChatModel } from "./ResolvedChatModel";

/** Droppy's own providers, an ACP agent's models, or whichever the mode names; every reader sees them the same way. */
export interface ChatModelCatalog
{
  list(): Promise<readonly ResolvedChatModel[]>;
  subscribe(listener: () => void): () => void;
}
