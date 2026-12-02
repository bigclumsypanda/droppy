import { Check, Pencil } from "lucide-react";
import { useTranslation } from "react-i18next";

import type { AcpAgentDefinition } from "@/Application/Agents/Acp/Interfaces/AcpAgentDefinition";
import { Badge } from "@/Views/Components/Ui/badge";
import { Button } from "@/Views/Components/Ui/button";
import { ConfirmDeleteButton } from "@/Views/Components/Workspace/Panels/ConfirmDeleteButton";
import { InspectorIconButton } from "@/Views/Components/Workspace/Panels/InspectorIconButton";
import { cn } from "@/Views/Lib/Cn/cn";

import { AcpAgentIcon } from "./AcpAgentIcon";

function standing(agent: AcpAgentDefinition): { readonly key: string; readonly dot: string }
{
  if (agent.installed) {
    return { key: "acp.page.status.installed", dot: "bg-success" };
  }

  if (agent.launches.length > 0) {
    return { key: "acp.page.status.runner", dot: "bg-muted-foreground/60" };
  }

  return { key: agent.custom ? "acp.page.status.customMissing" : "acp.page.status.missing", dot: "bg-warning" };
}

function startLine(agent: AcpAgentDefinition): string | null
{
  const launch = agent.launches[0];

  if (launch === undefined) {
    return null;
  }

  return [launch.command, ...launch.args].join(" ");
}

export function AcpAgentCard({ agent, inUse, busy = false, onUse, onEdit, onRemove }: {
  readonly agent: AcpAgentDefinition;
  readonly inUse: boolean;
  /** Droppy is working: Use waits until it is done. */
  readonly busy?: boolean;
  readonly onUse: () => void;
  readonly onEdit?: () => void;
  readonly onRemove?: () => void;
})
{
  const { t } = useTranslation("app");
  const state = standing(agent);
  const line = startLine(agent);
  const bundled = line?.includes("${DROPPY_DIR}") === true;

  return (
    <li className={cn("flex flex-col overflow-hidden rounded-lg border bg-background/40 transition-colors", inUse && "border-primary/50")} data-testid={`acp-agent-${agent.id}`}>
      <div className="flex items-center gap-3 px-4 py-3">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-muted text-foreground/85">
          <AcpAgentIcon icon={agent.icon} className="size-5" />
        </span>
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <div className="flex min-w-0 items-center gap-2">
            <span className="truncate text-base font-semibold">{agent.title}</span>
            {agent.version !== null && <span className="shrink-0 text-xs text-muted-foreground tabular-nums">{agent.version}</span>}
            {agent.custom && <Badge variant="outline">{t("acp.page.custom")}</Badge>}
          </div>
          {agent.description !== null && <span className="line-clamp-1 text-sm text-muted-foreground" title={agent.description}>{agent.description}</span>}
        </div>
        {onEdit !== undefined && (
          <InspectorIconButton label={t("acp.page.edit", { agent: agent.title })} onClick={onEdit}>
            <Pencil aria-hidden="true" />
          </InspectorIconButton>
        )}
        {onRemove !== undefined && <ConfirmDeleteButton confirmLabel={t("acp.page.removeConfirm")} label={t("acp.page.remove", { agent: agent.title })} onConfirm={onRemove} />}
        {inUse && (
          <Badge variant="secondary" className="h-7 gap-1 px-2.5">
            <Check aria-hidden="true" className="size-3.5" />
            {t("acp.page.inUse")}
          </Badge>
        )}
        {!inUse && (
          <Button type="button" size="sm" variant="outline" className="h-7" disabled={agent.launches.length === 0 || busy} onClick={onUse}>
            {t("acp.page.use")}
          </Button>
        )}
      </div>
      <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 border-t bg-muted/20 px-4 py-2.5 text-sm">
        <span className={cn("flex items-center gap-1.5", agent.installed ? "text-foreground" : "text-muted-foreground")}>
          <span aria-hidden="true" className={cn("size-2 rounded-full", state.dot)} />
          {t(state.key)}
        </span>
        {line !== null && (
          <code className="min-w-0 flex-1 truncate text-right font-mono text-xs text-muted-foreground" title={line}>
            {bundled ? t("acp.page.start.bundled") : line}
          </code>
        )}
      </div>
    </li>
  );
}
