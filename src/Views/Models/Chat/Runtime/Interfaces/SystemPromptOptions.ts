import type { ProjectPromptOptions } from "./ProjectPromptOptions";

export interface SystemPromptOptions extends ProjectPromptOptions
{
  /** Chats with attachments from before project files. */
  readonly chatAttachments?: boolean;
  readonly projectFiles?: boolean;
  readonly inquiries?: boolean;
  /** Goes last. */
  readonly userInstructions?: string;
}
