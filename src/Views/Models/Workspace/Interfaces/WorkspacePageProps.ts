import type { ReactNode } from "react";

import type { WorkspacePageHeaderProps } from "@/Views/Models/Workspace/Interfaces/WorkspacePageHeaderProps";

export interface WorkspacePageProps
{
  readonly testId: string;
  readonly children: ReactNode;
  /** `sections`: the header above, each child a full-width card of its own. */
  readonly layout?: "column" | "sections";
  readonly header?: WorkspacePageHeaderProps;
  readonly footer?: ReactNode;
  /** The same small gap above the content as under the tabs everywhere else. */
  readonly underTabs?: boolean;
}
