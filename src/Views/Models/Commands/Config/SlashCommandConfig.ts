import { BookMarked, FileText, ScanSearch, Shrink, SquarePen, TerminalSquare } from "lucide-react";

import type { SlashCommand } from "../Interfaces/SlashCommand";

/** In offer order; each is described in `voice:commands.<name>`. The folder's own commands follow them. */
export const SLASH_COMMANDS: readonly SlashCommand[] = [
  { name: "new", kind: "new", icon: SquarePen, description: null, takesText: false },
  { name: "compact", kind: "compact", icon: Shrink, description: null, takesText: false },
  { name: "init", kind: "prompt", icon: FileText, description: null, takesText: true },
  { name: "review", kind: "prompt", icon: ScanSearch, description: null, takesText: true },
];

export const USER_COMMAND_ICON = TerminalSquare;

export const SKILL_COMMAND_ICON = BookMarked;
