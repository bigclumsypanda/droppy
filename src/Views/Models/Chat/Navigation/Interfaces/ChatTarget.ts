export interface ChatTarget
{
  readonly projectId: string;
  /** null opens a new chat. */
  readonly chatId: string | null;
}
