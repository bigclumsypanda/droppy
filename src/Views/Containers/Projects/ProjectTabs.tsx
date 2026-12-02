import { FolderOpen, MessageCircle, Settings2, ShieldCheck } from "lucide-react";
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

export function ProjectTabs(properties: { readonly tab: ProjectTab; readonly onTab: (tab: ProjectTab) => void; readonly title: string; readonly aside?: ReactNode })
{
  const { t } = useTranslation("app");

  return (
    <div className="flex shrink-0 items-center justify-between gap-3 px-4 pt-3">
      <div role="tablist" aria-label={t("tabs.label")} className="flex items-center gap-0.5 rounded-full border border-border/60 bg-muted/30 p-0.5" data-testid="project-tabs">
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
                "flex h-7 max-w-48 items-center gap-1.5 rounded-full px-3 text-xs font-medium text-muted-foreground outline-none transition-[background-color,color,box-shadow] duration-200 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring",
                selected && "bg-background text-foreground shadow-xs",
              )}
              onClick={() => properties.onTab(value)}
              data-testid={`project-tab-${value}`}
            >
              <Icon aria-hidden="true" className="size-3.5 shrink-0" />
              <span className="truncate">{label}</span>
            </button>
          );
        })}
      </div>
      {properties.aside}
    </div>
  );
}
