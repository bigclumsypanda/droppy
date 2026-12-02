import type { SteeredMessage } from "./SteeredMessage";

/**
 * A turn takes what waits right after the calls it is making (`take`, exactly once); what it did not take goes as the
 * chat's next message once the turn has ended.
 */
export interface TurnInbox
{
  pending(): boolean;
  take(): readonly SteeredMessage[];
  /** Back at the front, in their order. */
  restore(messages: readonly SteeredMessage[]): void;
  subscribe(listener: () => void): () => void;
}
