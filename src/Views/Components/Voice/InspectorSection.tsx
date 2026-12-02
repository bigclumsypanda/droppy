import type { ReactNode } from "react";

import { cn } from "@/Views/Lib/Cn/cn";
import type { WhiteboardCallState } from "@/Views/Models/Voice/Types/WhiteboardCallState";

export function InspectorSection({ icon, title, detail, children }: { readonly icon: ReactNode; readonly title: string; readonly detail: string; readonly children: ReactNode })
{
  return (
    <section className="border-b px-4 py-3">
      <h2 className="mb-2 flex items-center gap-2 text-xs font-medium text-muted-foreground">
        {icon}
        <span className="flex-1">{title}</span>
        <span className="tabular-nums text-foreground">{detail}</span>
      </h2>
      {children}
    </section>
  );
}

export function StatusDot({ state }: { readonly state: WhiteboardCallState })
{
  return (
    <span
      aria-hidden="true"
      className={cn("size-1.5 shrink-0 rounded-full", state === "running" && "animate-pulse bg-chart-4", state === "done" && "bg-chart-2", state === "failed" && "bg-destructive")}
    />
  );
}
