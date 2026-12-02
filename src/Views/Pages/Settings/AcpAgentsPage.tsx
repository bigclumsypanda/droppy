import { Bot } from "lucide-react";
import { useTranslation } from "react-i18next";

import type { AcpAgentCatalog } from "@/Application/Agents/Acp/Models/AcpAgentCatalog";
import type { AcpAgentHost } from "@/Application/Agents/Acp/Models/AcpAgentHost";
import type { AcpCustomAgents } from "@/Application/Agents/Acp/Models/AcpCustomAgents";
import { WorkspacePage } from "@/Views/Components/Workspace/Page/WorkspacePage";
import { AcpAgentSettings } from "@/Views/Containers/Acp/AcpAgentSettings";
import type { SpeechSettingsStore } from "@/Views/Models/Voice/SpeechSettingsStore";

export function AcpAgentsPage(properties: {
  readonly catalog: AcpAgentCatalog;
  readonly host: AcpAgentHost;
  readonly settings: SpeechSettingsStore;
  readonly custom: AcpCustomAgents;
  /** Droppy is working: another agent is picked once it is done. */
  readonly busy?: boolean;
})
{
  const { t } = useTranslation("app");

  return (
    <WorkspacePage layout="sections" header={{ title: t("acp.page.title"), description: t("acp.page.description"), icon: Bot }} testId="acp-agents-page">
      <AcpAgentSettings {...properties} />
    </WorkspacePage>
  );
}
