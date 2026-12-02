/**
 * Only the sidebar's new-chat row listens, so a keystroke re-renders it alone. `sent` lets the title model start on a new
 * chat's first words at once.
 */
export class DraftTextFeed
{
  private text = "";
  private readonly listeners = new Set<() => void>();
  private readonly senders = new Set<(text: string) => void>();

  readonly get = (): string => this.text;

  set(text: string): void
  {
    if (text === this.text) {
      return;
    }

    this.text = text;

    for (const listener of [...this.listeners]) {
      listener();
    }
  }

  sent(text: string): void
  {
    for (const sender of [...this.senders]) {
      sender(text);
    }
  }

  onSent(sender: (text: string) => void): () => void
  {
    this.senders.add(sender);

    return () => this.senders.delete(sender);
  }

  readonly subscribe = (listener: () => void): () => void => {
    this.listeners.add(listener);

    return () => this.listeners.delete(listener);
  };
}
