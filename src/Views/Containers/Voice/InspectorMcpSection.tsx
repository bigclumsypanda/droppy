import { Plug } from "lucide-react";
import { useTranslation } from "react-i18next";

import type { RemoteMcpSnapshot } from "@/Application/Mcp/Interfaces/RemoteMcpSnapshot";
import { Switch } from "@/Views/Components/Ui/switch";
import { InspectorSection, StatusDot } from "@/Views/Components/Voice/InspectorSection";
import { cn } from "@/Views/Lib/Cn/cn";
import { INSPECTOR_SERVER_STATES } from "@/Views/Models/Voice/Config/InspectorConfig";

/**
 * A server switched off is not offered to the project's new chats, sparing the tokens its tools take; a chat already
 * begun keeps what it was told (its beginning stays cached).
 */
export function InspectorMcpSection({ mcp, muted, onMute }: {
  readonly mcp: RemoteMcpSnapshot;
  readonly muted: readonly string[];
  readonly onMute?: ((serverId: string, muted: boolean) => void) | undefined;
})
{
  const { t } = useTranslation("voice");
  const off = new Set(muted);
  const offered = mcp.servers.filter((server) => server.status === "connected" && !off.has(server.serverId));

  if (mcp.servers.length === 0) {
    return null;
  }

  return (
    <InspectorSection id="mcp" resizable icon={<Plug aria-hidden="true" className="size-3.5" />} title={t("inspector.mcp")} detail={String(offered.length)}>
      <ul className="flex flex-col gap-1">
        {mcp.servers.map((server) => {
          const on = !off.has(server.serverId);

          return (
            <li key={server.serverId} className="flex h-6 items-center gap-2 text-xs">
              <StatusDot state={INSPECTOR_SERVER_STATES[server.status] ?? "running"} />
              <span className={cn("min-w-0 flex-1 truncate", !on && "text-muted-foreground line-through decoration-muted-foreground/50")} title={server.displayName}>
                {server.displayName}
              </span>
              <span className="text-muted-foreground tabular-nums">{server.registeredToolCount}</span>
              {onMute !== undefined && (
                <Switch
                  size="sm"
                  checked={on}
                  aria-label={t(on ? "inspector.mcpOff" : "inspector.mcpOn", { server: server.displayName })}
                  onCheckedChange={(next) => onMute(server.serverId, !next)}
                  data-testid={`inspector-mcp-switch-${server.serverId}`}
                />
              )}
            </li>
          );
        })}
      </ul>
    </InspectorSection>
  );
}
