import type { TurnInbox } from "./TurnInbox";

export interface TurnInboxes
{
  of(chatId: string): TurnInbox;
}
