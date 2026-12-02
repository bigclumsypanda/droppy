import type { LucideIcon } from "lucide-react";

export interface SlashCommand
{
  readonly name: string;
  /**
   * `new` opens a new chat and `compact` summarizes the chat now (Droppy does both); `prompt` sends a prepared prompt
   * the agent answers (`/init`, `/review`, the folder's own commands).
   */
  readonly kind: "new" | "compact" | "prompt";
  readonly icon: LucideIcon;
  /** From its file (a folder's command); null for Droppy's own, whose words are the app's. */
  readonly description: string | null;
  /** Otherwise it goes as soon as it is picked. */
  readonly takesText: boolean;
}
