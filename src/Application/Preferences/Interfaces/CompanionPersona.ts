/** Who the companion is in a chat: the name it goes by and the user's instructions, which close its system prompt. */
export interface CompanionPersona
{
  readonly name: string;
  /** Empty when there are none. */
  readonly instructions: string;
}
