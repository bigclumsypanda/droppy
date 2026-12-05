import { ChevronRight } from "lucide-react";
import { type ReactNode, useContext, useRef } from "react";
import { useTranslation } from "react-i18next";

import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/Views/Components/Ui/collapsible";
import { cn } from "@/Views/Lib/Cn/cn";
import type { WhiteboardCallState } from "@/Views/Models/Voice/Types/WhiteboardCallState";
import { InspectorLayoutContext } from "@/Views/Providers/Voice/inspector-layout-context";

import { InspectorResizeHandle } from "./InspectorResizeHandle";

export function InspectorSection({ id, icon, title, detail, action, resizable = false, grow = false, children }: {
  readonly id: string;
  readonly icon: ReactNode;
  readonly title: string;
  readonly detail?: string;
  readonly action?: ReactNode;
  readonly resizable?: boolean;
  readonly grow?: boolean;
  readonly children: ReactNode;
})
{
  const { t } = useTranslation("voice");
  const layout = useContext(InspectorLayoutContext);
  const open = !(layout?.folded(id) ?? false);
  const sized = resizable && open && layout !== null;
  const height = layout?.height(id) ?? 0;
  const list = useRef<HTMLDivElement>(null);

  return (
    <Collapsible
      open={open}
      onOpenChange={(next) => layout?.fold(id, !next)}
      className={cn("flex shrink-0 flex-col", !sized && "border-b", grow && open && "min-h-32 flex-1 shrink")}
      data-inspector-section={id}
      data-state={open ? "open" : "closed"}
    >
      <h2 className="flex h-9 shrink-0 items-center gap-1 pr-3 text-xs font-medium text-muted-foreground">
        <CollapsibleTrigger
          className="group/trigger flex h-full min-w-0 flex-1 items-center gap-2 pl-4 text-left outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
          aria-label={t(open ? "inspector.fold" : "inspector.unfold", { section: title })}
        >
          {icon}
          <span className="min-w-0 flex-1 truncate">{title}</span>
          {detail !== undefined && <span className="tabular-nums text-foreground">{detail}</span>}
          <ChevronRight aria-hidden="true" className={cn("size-3.5 shrink-0 transition-transform duration-200 motion-reduce:transition-none", open && "rotate-90")} />
        </CollapsibleTrigger>
        {action}
      </h2>
      <CollapsibleContent className={cn("min-h-0", grow && "flex flex-1 flex-col")}>
        <div
          ref={list}
          className={cn("px-4 pb-3", sized && "overflow-y-auto", grow && "flex min-h-0 flex-1 flex-col px-0 pb-0")}
          style={sized ? { maxHeight: height } : undefined}
          data-testid={`inspector-list-${id}`}
        >
          {children}
        </div>
      </CollapsibleContent>
      {sized && layout !== null && (
        <InspectorResizeHandle
          height={height}
          shown={() => list.current?.offsetHeight ?? null}
          label={t("inspector.resize", { section: title })}
          onPreview={(next) => layout.previewHeight(id, next)}
          onCommit={(next) => layout.commitHeight(id, next)}
        />
      )}
    </Collapsible>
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
