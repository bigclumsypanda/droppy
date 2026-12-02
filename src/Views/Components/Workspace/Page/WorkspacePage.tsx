import { WorkspacePageHeader } from "@/Views/Components/Workspace/Page/WorkspacePageHeader";
import { cn } from "@/Views/Lib/Cn/cn";
import { RAIL_PAGE_COLUMN } from "@/Views/Models/App/Config/RailPageLayout";
import type { WorkspacePageProps } from "@/Views/Models/Workspace/Interfaces/WorkspacePageProps";

export function WorkspacePage({ testId, children, footer, layout = "column", header, underTabs = false }: WorkspacePageProps)
{
  if (layout === "column") {
    return (
      <div className="droppy-workspace-page h-full min-h-0 min-w-0 overflow-auto bg-background text-sm" data-testid={testId}>
        <div className={cn(RAIL_PAGE_COLUMN, "flex min-h-full min-w-0 flex-col px-4")}>
          {children}
          {footer}
        </div>
      </div>
    );
  }

  return (
    <div className="droppy-workspace-page h-full min-h-0 min-w-0 overflow-auto bg-background text-sm" data-testid={testId}>
      <div className={cn(RAIL_PAGE_COLUMN, "flex min-w-0 flex-col gap-6 px-4 py-5 animate-in fade-in duration-200", underTabs && "pt-6")}>
        {header !== undefined && <WorkspacePageHeader {...header} />}
        <div className="flex min-w-0 flex-col gap-5">{children}</div>
        {footer}
      </div>
    </div>
  );
}
