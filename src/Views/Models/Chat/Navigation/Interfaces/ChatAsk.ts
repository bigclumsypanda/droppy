export interface ChatAsk
{
  readonly text: string;
  /** null for none. */
  readonly picture: File | null;
  /** Opens a new chat in the project on screen instead. */
  readonly newChat: boolean;
  /** News for the agent (what the user did), never shown as a request. */
  readonly notice?: boolean;
  /** A notice that may begin a chat; others are dropped until the chat has begun. */
  readonly opens?: boolean;
}
