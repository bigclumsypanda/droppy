import { ClipboardList, Eye, FileText, Globe, Images, Info, type LucideIcon, MousePointer2, Presentation, ShieldCheck, SquareTerminal } from "lucide-react";
import { useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";

import { LOCKED_TOOLS, TOOL_SWITCH_AREAS, TOOL_SWITCH_GROUPS, type ToolSwitchGroupId } from "@/Application/Agents/Config/ToolSwitchConfig";
import type { ProjectFile } from "@/Domain/Project/Interfaces/ProjectFile";
import { Button } from "@/Views/Components/Ui/button";
import { WorkspacePage } from "@/Views/Components/Workspace/Page/WorkspacePage";

import { ToolPermissionCard } from "./ToolPermissionCard";

const GROUP_ICONS: Readonly<Record<ToolSwitchGroupId, LucideIcon>> = {
  files: FileText,
  shell: SquareTerminal,
  desktop: MousePointer2,
  clipboard: ClipboardList,
  observer: Eye,
  web: Globe,
  library: Images,
  whiteboard: Presentation,
};

/** For the chats outside projects these are the home's switches. `say` cannot be turned off. */
export function ToolSwitchesPage({ project, home, onChange }: {
  readonly project: ProjectFile;
  readonly home: boolean;
  readonly onChange: (disabled: readonly string[]) => void;
})
{
  const { t } = useTranslation("project");
  const disabled = new Set(project.agentConfiguration.disabledTools);
  // The switches as last asked for: two quick toggles before the project comes back saved build on each other.
  const asked = useRef<ReadonlySet<string>>(disabled);
  const switchable = new Set(TOOL_SWITCH_GROUPS.flatMap((group) => group.tools));
  const off = [...disabled].filter((tool) => switchable.has(tool)).length;

  useEffect(() => {
    asked.current = new Set(project.agentConfiguration.disabledTools);
  }, [project.agentConfiguration.disabledTools]);

  const set = (tools: readonly string[], on: boolean): void => {
    const next = new Set(asked.current);

    for (const tool of tools) {
      if (on) {
        next.delete(tool);
      } else {
        next.add(tool);
      }
    }

    asked.current = next;
    onChange([...next]);
  };

  return (
    <WorkspacePage
      layout="sections"
      header={{
        title: t("security.title"),
        description: home ? t("security.homeDescription") : t("security.projectDescription", { name: project.name }),
        icon: ShieldCheck,
      }}
      testId="security-panel"
      underTabs
    >
      <div className="flex min-w-0 flex-wrap items-center gap-3 rounded-xl border bg-card px-4 py-3 shadow-xs" role="status" data-testid="security-summary">
        <ShieldCheck aria-hidden="true" className={off === 0 ? "size-4 shrink-0 text-primary" : "size-4 shrink-0 text-muted-foreground"} />
        <p className="min-w-0 flex-1 text-sm">{off === 0 ? t("security.allOn") : t("security.someOff", { count: off })}</p>
        {off > 0 && (
          <Button size="sm" variant="outline" onClick={() => set([...switchable], true)} data-testid="security-allow-all">
            {t("security.allowAll")}
          </Button>
        )}
      </div>
      {TOOL_SWITCH_AREAS.map((area) => (
        <section key={area} aria-labelledby={`security-area-${area}`} className="flex min-w-0 flex-col gap-2.5">
          <h2 id={`security-area-${area}`} className="px-1 text-xs font-medium tracking-wide text-muted-foreground uppercase">{t(`security.areas.${area}`)}</h2>
          {/* Each card spans three rows here (a subgrid): a row's cards match in height and their "Choose actions" line up. */}
          <div className="grid min-w-0 gap-3 md:grid-cols-2 md:gap-y-0">
            {TOOL_SWITCH_GROUPS.filter((group) => group.area === area).map((group, index, groups) => (
              <ToolPermissionCard
                // The last of an odd number takes the whole row, so no card stands beside a hole.
                className={index === groups.length - 1 && groups.length % 2 === 1 ? "md:col-span-2" : undefined}
                key={group.id}
                id={group.id}
                icon={GROUP_ICONS[group.id]}
                tools={group.tools}
                locked={group.id === "whiteboard" ? [...LOCKED_TOOLS] : []}
                disabled={disabled}
                onSet={set}
              />
            ))}
          </div>
        </section>
      ))}
      <p className="flex max-w-3xl gap-2 px-1 text-xs text-pretty text-muted-foreground" data-testid="security-running-note">
        <Info aria-hidden="true" className="mt-px size-3.5 shrink-0" />
        {t("security.runningNote")}
      </p>
    </WorkspacePage>
  );
}
