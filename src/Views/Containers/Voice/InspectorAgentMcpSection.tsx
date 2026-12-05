import { SquareTerminal } from "lucide-react";
import { useSyncExternalStore } from "react";
import { useTranslation } from "react-i18next";

import type { AcpAgentHost } from "@/Application/Agents/Acp/Models/AcpAgentHost";
import { InspectorSection, StatusDot } from "@/Views/Components/Voice/InspectorSection";
import { INSPECTOR_SERVER_STATES } from "@/Views/Models/Voice/Config/InspectorConfig";

/**
 * The agent's own servers, as it last told them; they are the agent's to switch. An agent that cannot tell them (ACP
 * has no way to ask) shows no section.
 */
export function InspectorAgentMcpSection({ host }: { readonly host: AcpAgentHost })
{
  const { t } = useTranslation("voice");
  const servers = useSyncExternalStore((listener) => host.ownServers.subscribe(listener), () => host.ownServers.current());
  const agent = useSyncExternalStore((listener) => host.subscribe(listener), () => host.title);

  if (servers === null || servers.length === 0) {
    return null;
  }

  return (
    <InspectorSection
      id="agent-mcp"
      resizable
      icon={<SquareTerminal aria-hidden="true" className="size-3.5" />}
      title={t("inspector.agentMcp", { agent })}
      detail={String(servers.filter((server) => server.status === "connected").length)}
    >
      <ul className="flex flex-col gap-1" data-testid="inspector-agent-mcp">
        {servers.map((server) => (
          <li key={server.name} className="flex h-6 items-center gap-2 text-xs">
            <StatusDot state={INSPECTOR_SERVER_STATES[server.status] ?? (server.status === "failed" ? "failed" : "running")} />
            <span className="min-w-0 flex-1 truncate" title={`${server.name} · ${server.status}`}>{server.name}</span>
            <span className="text-muted-foreground tabular-nums">{server.tools}</span>
          </li>
        ))}
      </ul>
    </InspectorSection>
  );
}
