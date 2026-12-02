import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

export interface WorkspacePageHeaderProps
{
  /** Or a control standing for it (a name renamed in place). */
  readonly title: ReactNode;
  readonly description: string;
  readonly icon: LucideIcon;
  readonly actions?: ReactNode;
}
