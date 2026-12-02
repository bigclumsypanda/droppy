import type { AgentReminder } from "../Interfaces/AgentReminder";

export class AgentReminders
{
  private readonly now: () => number;
  private readonly due: (reminder: AgentReminder) => void;
  private readonly waiting = new Map<string, { readonly reminder: AgentReminder; readonly timer: ReturnType<typeof setTimeout> }>();

  constructor(now: () => number, due: (reminder: AgentReminder) => void)
  {
    this.now = now;
    this.due = due;
  }

  set(id: string, chatId: string, seconds: number, note: string): void
  {
    const reminder: AgentReminder = { id, chatId, note, seconds, dueAt: this.now() + seconds * 1000 };

    this.waiting.set(id, {
      reminder,
      timer: setTimeout(() => {
        this.waiting.delete(id);
        this.due(reminder);
      }, seconds * 1000),
    });
  }

  /** Soonest first. */
  list(chatId: string): readonly AgentReminder[]
  {
    return [...this.waiting.values()].map((entry) => entry.reminder).filter((reminder) => reminder.chatId === chatId).sort((a, b) => a.dueAt - b.dueAt);
  }

  clear(): void
  {
    for (const entry of this.waiting.values()) {
      clearTimeout(entry.timer);
    }

    this.waiting.clear();
  }
}
