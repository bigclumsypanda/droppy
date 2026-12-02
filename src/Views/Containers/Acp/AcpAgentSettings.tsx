import { Bot, Plus, SquareTerminal } from "lucide-react";
import { useEffect, useState, useSyncExternalStore } from "react";
import { useTranslation } from "react-i18next";

import type { AcpAgentCatalog } from "@/Application/Agents/Acp/Models/AcpAgentCatalog";
import type { AcpAgentHost } from "@/Application/Agents/Acp/Models/AcpAgentHost";
import type { AcpCustomAgents } from "@/Application/Agents/Acp/Models/AcpCustomAgents";
import { AcpAgentCard } from "@/Views/Components/Acp/AcpAgentCard";
import { AcpCustomAgentForm } from "@/Views/Components/Acp/AcpCustomAgentForm";
import { PageSection } from "@/Views/Components/App/PageSection";
import { Button } from "@/Views/Components/Ui/button";
import { RefreshIcon } from "@/Views/Components/Workspace/Panels/RefreshIcon";
import { AcpCustomAgentFormModel } from "@/Views/Models/Acp/AcpCustomAgentFormModel";
import type { AcpCustomAgentFormState } from "@/Views/Models/Acp/Interfaces/AcpCustomAgentFormState";
import type { SpeechSettingsStore } from "@/Views/Models/Voice/SpeechSettingsStore";
import { useNotifications } from "@/Views/Providers/Notifications/notifications-context";

/** Droppy offers no sign-in: each agent signs in through its own CLI. */
export function AcpAgentSettings({ catalog, host, settings, custom, busy = false }: {
  readonly catalog: AcpAgentCatalog;
  readonly host: AcpAgentHost;
  readonly settings: SpeechSettingsStore;
  readonly custom: AcpCustomAgents;
  /** Droppy is working: picking another agent (which ends the running one) waits until it is done. */
  readonly busy?: boolean;
})
{
  const { t } = useTranslation("app");
  const { notify } = useNotifications();
  const agents = useSyncExternalStore((listener) => catalog.subscribe(listener), () => catalog.current());
  const saved = useSyncExternalStore((listener) => settings.subscribe(listener), () => settings.current.acpAgent);
  const hosted = useSyncExternalStore((listener) => host.subscribe(listener), () => host.agent.id);
  const [looking, setLooking] = useState(false);
  const [form, setForm] = useState<AcpCustomAgentFormState | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const inUse = agents.some((agent) => agent.id === saved && agent.launches.length > 0) ? saved : hosted;

  useEffect(() => {
    void catalog.list();
  }, [catalog]);

  const failed = (error: unknown): void => {
    notify(error instanceof Error ? error.message : String(error), { tone: "error" });
  };

  const use = (id: string): void => {
    void settings.update({ acpAgent: id }).then(() => host.repick()).catch(failed);
  };

  const lookAgain = (): void => {
    setLooking(true);
    void catalog.refresh().catch(failed).finally(() => setLooking(false));
  };

  const save = (): void => {
    if (form === null) {
      return;
    }

    const made = AcpCustomAgentFormModel.toAgent(form, () => crypto.randomUUID(), new Date().toISOString());

    if ("error" in made) {
      setFormError(made.error);

      return;
    }

    void custom.put(made.agent).then(() => {
      setForm(null);
      setFormError(null);
    }).catch(failed);
  };

  const edit = (state: AcpCustomAgentFormState | null): void => {
    setForm(state);
    setFormError(null);
  };

  return (
    <>
      <PageSection
        icon={Bot}
        title={t("acp.page.agents")}
        description={t("acp.page.agentsHint")}
        testId="acp-agents"
        actions={
          <Button type="button" size="sm" variant="outline" className="gap-1.5" disabled={looking} onClick={lookAgain}>
            <RefreshIcon spinning={looking} />
            {t("acp.page.lookAgain")}
          </Button>
        }
      >
        {agents.length === 0 && <p className="text-sm text-muted-foreground">{t("acp.page.loading")}</p>}
        <ul className="flex flex-col gap-2">
          {agents.filter((agent) => !agent.custom).map((agent) => <AcpAgentCard key={agent.id} agent={agent} inUse={agent.id === inUse} busy={busy} onUse={() => use(agent.id)} />)}
        </ul>
      </PageSection>
      <PageSection
        icon={SquareTerminal}
        title={t("acp.page.customTitle")}
        description={t("acp.page.customHint")}
        testId="acp-custom-agents"
        actions={form === null && (
          <Button type="button" size="sm" variant="outline" className="gap-1.5" onClick={() => edit(AcpCustomAgentFormModel.empty())}>
            <Plus aria-hidden="true" className="size-3.5" />
            {t("acp.page.addCustom")}
          </Button>
        )}
      >
        {form !== null && <AcpCustomAgentForm state={form} error={formError} onChange={setForm} onCancel={() => edit(null)} onSave={save} />}
        <ul className="flex flex-col gap-2">
          {agents.filter((agent) => agent.custom).map((agent) => {
            const stored = custom.list().find((entry) => entry.id === agent.id);

            return (
              <AcpAgentCard
                key={agent.id}
                agent={agent}
                inUse={agent.id === inUse}
                busy={busy}
                onUse={() => use(agent.id)}
                onEdit={stored === undefined ? undefined : () => edit(AcpCustomAgentFormModel.from(stored))}
                onRemove={() => void custom.remove(agent.id).catch(failed)}
              />
            );
          })}
        </ul>
      </PageSection>
    </>
  );
}
