import { FolderOpen, MessageCircle, ScrollText, Settings2, ShieldCheck } from "lucide-react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";

import { cn } from "@/Views/Lib/Cn/cn";
import type { ProjectTab } from "@/Views/Models/App/Types/ProjectTab";

const TABS = [
  { value: "chat", icon: MessageCircle },
  { value: "files", icon: FolderOpen },
  { value: "project", icon: Settings2 },
  { value: "security", icon: ShieldCheck },
] as const satisfies readonly { readonly value: ProjectTab; readonly icon: unknown }[];

export function ProjectTabs(properties: {
  readonly tab: ProjectTab;
  readonly onTab: (tab: ProjectTab) => void;
  readonly title: string;
  readonly aside?: ReactNode;
  readonly log?: { readonly open: boolean; readonly onToggle: () => void };
})
{
  const { t } = useTranslation("app");
  const away = properties.log?.open === true;

  return (
    <div className="@container/header flex shrink-0 items-center justify-between gap-3 overflow-hidden px-4 pt-3">
      <div
        role="tablist"
        aria-label={t("tabs.label")}
        className={cn(
          "flex min-w-0 max-w-[48rem] items-center gap-0.5 rounded-full border border-border/60 bg-muted/30 p-0.5 transition-[opacity,translate,max-width] duration-300 ease-out motion-reduce:transition-none",
          away && "pointer-events-none min-w-0 max-w-0 -translate-x-6 overflow-hidden opacity-0",
        )}
        inert={away}
        data-testid="project-tabs"
      >
        {TABS.map(({ value, icon: Icon }) => {
          const selected = properties.tab === value;
          const label = value === "project" ? properties.title : t(`tabs.${value}`);

          return (
            <button
              key={value}
              type="button"
              role="tab"
              aria-selected={selected}
              className={cn(
                "flex h-7 min-w-0 max-w-32 items-center gap-1.5 rounded-full px-3 text-xs @max-[50rem]/header:px-2.5 font-medium text-muted-foreground outline-none transition-[background-color,color,box-shadow] duration-200 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring",
                selected && "bg-background text-foreground shadow-xs",
              )}
              onClick={() => properties.onTab(value)}
              data-testid={`project-tab-${value}`}
            >
              <Icon aria-hidden="true" className="size-3.5 shrink-0 @max-[50rem]/header:size-4" />
              <span className="truncate @max-[50rem]/header:sr-only">{label}</span>
            </button>
          );
        })}
      </div>
      <div className="ml-auto flex items-center gap-2">
        <div
          className={cn(
            "max-w-[48rem] transition-[opacity,translate,max-width] duration-300 ease-out motion-reduce:transition-none",
            away && "pointer-events-none min-w-0 max-w-0 translate-x-6 overflow-hidden opacity-0",
          )}
          inert={away}
        >
          {properties.aside}
        </div>
        {properties.log !== undefined && <LogButton open={away} onToggle={properties.log.onToggle} />}
      </div>
    </div>
  );
}

function LogButton({ open, onToggle }: { readonly open: boolean; readonly onToggle: () => void })
{
  const { t } = useTranslation("editor");
  const label = t(open ? "chatLog.hide" : "chatLog.show");

  return (
    <div className="flex shrink-0 items-center rounded-full border border-border/60 bg-muted/30 p-0.5">
      <button
        type="button"
        aria-pressed={open}
        aria-label={label}
        title={label}
        className={cn(
          "flex h-7 items-center gap-1.5 rounded-full px-3 text-xs @max-[50rem]/header:px-2.5 font-medium text-muted-foreground outline-none transition-[background-color,color,box-shadow] duration-200 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring",
          open && "bg-background text-foreground shadow-xs",
        )}
        onClick={onToggle}
        data-testid="chat-log-toggle"
      >
        <ScrollText aria-hidden="true" className="size-3.5 shrink-0 @max-[50rem]/header:size-4" />
        <span className="@max-[50rem]/header:sr-only">{t("chatLog.button")}</span>
      </button>
    </div>
  );
}
