import type { AcpAgentCatalog } from "@/Application/Agents/Acp/Models/AcpAgentCatalog";
import type { AcpAgentHost } from "@/Application/Agents/Acp/Models/AcpAgentHost";
import type { AcpCustomAgents } from "@/Application/Agents/Acp/Models/AcpCustomAgents";
import type { DocumentAgentRunner } from "@/Application/Agents/Interfaces/DocumentAgentRunner";
import type { AgentBackground } from "@/Application/Agents/Models/AgentBackground";
import type { AgentEventTap } from "@/Application/Agents/Models/AgentEventTap";
import type { ConversationNotes } from "@/Application/Agents/Models/ConversationNotes";
import type { Observer } from "@/Application/Agents/Models/Observer";

export interface AgentRuntimes
{
  readonly chatRunner: DocumentAgentRunner;
  readonly turns: AgentEventTap;
  readonly notes: ConversationNotes;
  readonly background: AgentBackground;
  readonly observer: Observer;
  readonly acp: AcpAgentHost;
  readonly acpAgents: AcpAgentCatalog;
  readonly acpCustom: AcpCustomAgents;
}
