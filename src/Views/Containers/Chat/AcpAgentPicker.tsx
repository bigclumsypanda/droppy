import { useAui, useAuiState } from "@assistant-ui/react";
import { Lock } from "lucide-react";
import { useEffect, useMemo, useSyncExternalStore } from "react";
import { useTranslation } from "react-i18next";

import type { AcpAgentDefinition } from "@/Application/Agents/Acp/Interfaces/AcpAgentDefinition";
import type { AcpAgentCatalog } from "@/Application/Agents/Acp/Models/AcpAgentCatalog";
import type { AcpAgentHost } from "@/Application/Agents/Acp/Models/AcpAgentHost";
import { AcpAgentIcon } from "@/Views/Components/Acp/AcpAgentIcon";
import { COMPOSER_CHIP } from "@/Views/Components/Chat/Config/ComposerChipConfig";
import { Button } from "@/Views/Components/Ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/Views/Components/Ui/popover";
import {
  type ModelOption,
  ModelSelectorContent,
  ModelSelectorList,
  ModelSelectorRoot,
  ModelSelectorSearch,
  ModelSelectorTrigger,
  ModelSelectorValue,
} from "@/Views/Components/Vendor/AssistantUi/model-selector.aui";
import { cn } from "@/Views/Lib/Cn/cn";
import type { SpeechSettingsStore } from "@/Views/Models/Voice/SpeechSettingsStore";
import { useNotifications } from "@/Views/Providers/Notifications/notifications-context";

function statusKey(agent: AcpAgentDefinition): "acp.installed" | "acp.fromRegistry" | "acp.notInstalled"
{
  if (agent.installed) {
    return "acp.installed";
  }

  return agent.launches.length > 0 ? "acp.fromRegistry" : "acp.notInstalled";
}

/**
 * Picking one ends the running agent and starts it. An agent that cannot start here (its CLI is not installed) is
 * listed but cannot be picked. Once the chat has begun the agent is locked, as its model is.
 */
export function AcpAgentPicker({ catalog, host, settings }: { readonly catalog: AcpAgentCatalog; readonly host: AcpAgentHost; readonly settings: SpeechSettingsStore })
{
  const { t } = useTranslation("app");
  const { notify } = useNotifications();
  const on = useSyncExternalStore((listener) => settings.subscribe(listener), () => settings.current.acpOn);
  const agents = useSyncExternalStore((listener) => catalog.subscribe(listener), () => catalog.current());
  const saved = useSyncExternalStore((listener) => settings.subscribe(listener), () => settings.current.acpAgent);
  const hosted = useSyncExternalStore((listener) => host.subscribe(listener), () => host.agent.id);
  // The saved pick while it can start (the host learns it only as it starts the agent), else the agent the host runs.
  const running = agents.some((agent) => agent.id === saved && agent.launches.length > 0) ? saved : hosted;
  const begun = useAuiState((state) => state.thread.messages.length > 0);
  const working = useAuiState((state) => state.thread.isRunning);
  const aui = useAui();

  useEffect(() => {
    if (on) {
      void catalog.list();
    }
  }, [catalog, on]);

  const options = useMemo((): readonly ModelOption[] =>
    agents.map((agent) => ({
      id: agent.id,
      name: agent.title,
      icon: <AcpAgentIcon icon={agent.icon} />,
      description: t(statusKey(agent)),
      disabled: agent.launches.length === 0,
      keywords: [agent.id],
    })), [agents, t]);

  if (!on || options.length === 0) {
    return null;
  }

  const pick = (id: string): void => {
    if (id === running) {
      return;
    }

    void settings.update({ acpAgent: id }).then(() => host.repick()).catch((error: unknown) => {
      notify(t("acp.failed", { agent: agents.find((agent) => agent.id === id)?.title ?? id, message: error instanceof Error ? error.message : String(error) }), { tone: "error" });
    });
  };

  if (begun) {
    const agent = agents.find((candidate) => candidate.id === running);
    const name = agent?.title ?? running;

    return (
      <span data-testid="acp-agent-picker" className="min-w-0">
        <Popover>
          <PopoverTrigger
            data-testid="acp-agent-locked"
            aria-label={t("acp.locked.label", { agent: name })}
            className={cn("group flex max-w-48 min-w-0 items-center gap-1.5 outline-none", COMPOSER_CHIP)}
          >
            <Lock aria-hidden="true" className="size-3 shrink-0 opacity-70 transition-transform duration-300 group-hover:-rotate-12" />
            <AcpAgentIcon icon={agent?.icon ?? null} />
            <span className="truncate">{name}</span>
          </PopoverTrigger>
          <PopoverContent side="top" align="start" sideOffset={8} className="w-72 rounded-xl p-3.5">
            <p className="text-sm font-medium">{t("acp.locked.title")}</p>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{t("acp.locked.body", { agent: name })}</p>
            <Button type="button" variant="outline" size="sm" className="mt-3 h-7 text-xs" disabled={working} onClick={() => void aui.threads.switchToNewThread()}>
              {t("acp.locked.newChat")}
            </Button>
          </PopoverContent>
        </Popover>
      </span>
    );
  }

  return (
    <span data-testid="acp-agent-picker" className="min-w-0 duration-200 animate-in fade-in-0 slide-in-from-left-1 motion-reduce:animate-none">
      <ModelSelectorRoot models={options} value={running} onValueChange={pick}>
        <ModelSelectorTrigger variant="ghost" size="sm" aria-label={t("acp.pick")} className={cn("max-w-48 [&>svg]:size-3.5", COMPOSER_CHIP)}>
          <ModelSelectorValue showEffort={false} />
        </ModelSelectorTrigger>
        <ModelSelectorContent align="start" side="top" searchable>
          <ModelSelectorSearch placeholder={t("acp.search")} />
          <ModelSelectorList />
        </ModelSelectorContent>
      </ModelSelectorRoot>
    </span>
  );
}
