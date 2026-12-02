import type { TFunction } from "i18next";

import type { FileDropInput } from "@/Application/Projects/Files/Drop/Interfaces/FileDropInput";

export interface WorkspaceDropInput
{
  /** Null when the runtime cannot read dropped paths. */
  readonly addChatFiles: ((inputs: readonly FileDropInput[]) => Promise<void>) | null;
  /** Null without an active project. */
  readonly addProjectFiles: ((paths: readonly string[]) => Promise<void>) | null;
  readonly t: TFunction;
}
