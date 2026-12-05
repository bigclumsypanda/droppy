import type { CompleteAttachment } from "@assistant-ui/react";

import type { QueuedMessage } from "./Interfaces/QueuedMessage";

/**
 * After opencode's queue. A turn under way takes everything waiting right after its calls (`takeAll`); what is left when
 * a turn ends goes as the next message, one turn at a time (`next`). A turn the user stopped holds what was waiting (it
 * goes with Send now, or after the next turn that ends by itself). Kept for the app's run, per chat.
 */
export class ChatQueue
{
  private readonly byChat = new Map<string, QueuedMessage[]>();
  private readonly listeners = new Set<() => void>();
  private readonly held = new Set<string>();
  private readonly firm = new Set<string>();
  private count = 0;
  private revisionValue = 0;
  private hurried: string | null = null;
  /** Other news waits until its turn has begun. */
  private sendingIn: string | null = null;

  get revision(): number
  {
    return this.revisionValue;
  }

  list(chatId: string | null): readonly QueuedMessage[]
  {
    return chatId === null ? [] : this.byChat.get(chatId) ?? [];
  }

  /** The user's own messages, not news for the agent. */
  shown(chatId: string | null): readonly QueuedMessage[]
  {
    return this.list(chatId).filter((message) => message.notice !== true);
  }

  add(chatId: string, text: string, attachments: readonly CompleteAttachment[], notice = false): void
  {
    this.count += 1;

    if (!notice && this.firm.delete(chatId)) {
      this.held.delete(chatId);
    }

    this.byChat.set(chatId, [...this.list(chatId), { id: `queued-${this.count}`, text, attachments, ...(notice ? { notice: true } : {}) }]);
    this.changed();
  }

  remove(chatId: string, id: string): QueuedMessage | null
  {
    const queued = this.list(chatId);
    const found = queued.find((message) => message.id === id) ?? null;

    if (found !== null) {
      this.byChat.set(chatId, queued.filter((message) => message !== found));
      this.changed();
    }

    return found;
  }

  /** The turn under way takes it after its calls (which give way), else it starts one. */
  hurry(chatId: string, id: string): void
  {
    const queued = this.list(chatId);
    const found = queued.find((message) => message.id === id);

    if (found !== undefined) {
      this.byChat.set(chatId, [found, ...queued.filter((message) => message !== found)]);
      this.hurried = chatId;
      this.held.delete(chatId);
      this.firm.delete(chatId);
      this.changed();
    }
  }

  takeAll(chatId: string): readonly QueuedMessage[]
  {
    const taken = this.list(chatId);

    if (taken.length === 0 || this.firm.has(chatId)) {
      return [];
    }

    this.byChat.set(chatId, []);
    this.held.delete(chatId);

    if (this.hurried === chatId) {
      this.hurried = null;
    }

    this.changed();

    return taken;
  }

  /** Back at the front, in their order. */
  restore(chatId: string, messages: readonly QueuedMessage[]): void
  {
    if (messages.length > 0) {
      this.byChat.set(chatId, [...messages, ...this.list(chatId)]);
      this.changed();
    }
  }

  /** What waits now is held. */
  stopped(chatId: string): void
  {
    if (this.list(chatId).length > 0 && this.hurried !== chatId) {
      this.held.add(chatId);
    }
  }

  hold(chatId: string): void
  {
    if (this.list(chatId).some((message) => message.notice !== true)) {
      this.held.add(chatId);
      this.firm.add(chatId);
    }
  }

  release(chatId: string): void
  {
    this.firm.delete(chatId);
  }

  /** null while nothing waits or a stop holds it (unless asked to go now). Until `began`, the chat is `busy` with it. */
  next(chatId: string): QueuedMessage | null
  {
    const [first, ...rest] = this.list(chatId);

    if (first === undefined || (this.held.has(chatId) && this.hurried !== chatId)) {
      return null;
    }

    this.byChat.set(chatId, rest);
    this.hurried = null;
    this.sendingIn = chatId;
    this.changed();

    return first;
  }

  began(chatId: string): void
  {
    if (this.sendingIn === chatId) {
      this.sendingIn = null;
    }

    if (!this.firm.has(chatId)) {
      this.held.delete(chatId);
    }
  }

  busy(chatId: string): boolean
  {
    return this.list(chatId).length > 0 || this.sendingIn === chatId;
  }

  subscribe(listener: () => void): () => void
  {
    this.listeners.add(listener);

    return () => this.listeners.delete(listener);
  }

  private changed(): void
  {
    this.revisionValue += 1;

    for (const listener of this.listeners) {
      listener();
    }
  }
}
