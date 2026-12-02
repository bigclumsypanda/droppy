export interface AgentReminder
{
  readonly id: string;
  readonly chatId: string;
  readonly note: string;
  readonly seconds: number;
  /** Ms since the epoch. */
  readonly dueAt: number;
}
