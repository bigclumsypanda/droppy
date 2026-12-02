import type { ChatAsk } from "./Interfaces/ChatAsk";
import type { ChatTarget } from "./Interfaces/ChatTarget";

/**
 * The sidebar asks for a chat (perhaps of a project whose runtime is not mounted yet); that project's conversation takes
 * the request once ready, so a request made while projects switch is never lost. Launcher asks go the same way.
 *
 * A chat asked for is on its way (`coming`, `opening`) until the conversation shows it (`shown`; `opened` when the switch
 * fails): meanwhile a just-mounted runtime shows a new empty chat that is not the one coming, and the whiteboard must not take
 * it for one.
 */
export class ChatNavigator
{
  private pending: ChatTarget | null = null;
  private launching = true;
  private asks: ChatAsk[] = [];
  private readonly listeners = new Set<() => void>();
  /** Until `opened`. */
  private switching: ChatTarget | null = null;
  /** Kept apart from the requests' listeners: telling the whiteboard must not hand a request round again. */
  private readonly openingListeners = new Set<() => void>();

  request(target: ChatTarget): void
  {
    this.pending = target;
    // A new request takes the place of a switch still under way.
    this.switching = null;
    this.openingChanged();

    for (const listener of [...this.listeners]) {
      listener();
    }
  }

  /** Taken, so it is handled once; null when there is none. */
  take(projectId: string): ChatTarget | null
  {
    const launching = this.launching;
    const pending = this.pending;

    this.launching = false;

    if (launching && pending === null) {
      return { projectId, chatId: null };
    }

    if (pending?.projectId !== projectId) {
      return null;
    }

    this.pending = null;
    this.switching = pending.chatId === null ? null : pending;
    this.openingChanged();

    return pending;
  }

  shown(chatId: string | null): void
  {
    if (this.switching !== null && this.switching.chatId === chatId) {
      this.opened();
    }
  }

  /** Also when it could not be made. */
  opened(): void
  {
    if (this.switching !== null) {
      this.switching = null;
      this.openingChanged();
    }
  }

  /** null when none, or when a new chat was asked for. */
  coming(): ChatTarget | null
  {
    if (this.pending !== null && this.pending.chatId !== null) {
      return this.pending;
    }

    return this.switching;
  }

  opening(projectId: string): boolean
  {
    return this.coming()?.projectId === projectId;
  }

  watchOpening(listener: () => void): () => void
  {
    this.openingListeners.add(listener);

    return () => this.openingListeners.delete(listener);
  }

  /** Words alone go into the chat on screen. */
  ask(ask: string | ChatAsk): void
  {
    this.asks.push(typeof ask === "string" ? { text: ask, picture: null, newChat: false } : ask);

    for (const listener of [...this.listeners]) {
      listener();
    }
  }

  /** Taken, so each is sent once. */
  takeAsks(): readonly ChatAsk[]
  {
    const asks = this.asks;

    this.asks = [];

    return asks;
  }

  private openingChanged(): void
  {
    for (const listener of [...this.openingListeners]) {
      listener();
    }
  }

  subscribe(listener: () => void): () => void
  {
    this.listeners.add(listener);

    return () => this.listeners.delete(listener);
  }
}
