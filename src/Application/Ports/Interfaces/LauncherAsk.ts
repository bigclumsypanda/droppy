/** Enter: the text; Shift+Enter: a picture of the screen too; Ctrl+Enter: into a new chat. */
export interface LauncherAsk
{
  readonly text: string;
  /** The text may then be empty. */
  readonly screenshot: boolean;
  /** Shown in the main window, instead of the chat on screen. */
  readonly newChat: boolean;
}
