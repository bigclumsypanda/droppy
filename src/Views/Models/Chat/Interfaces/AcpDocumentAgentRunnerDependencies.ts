import type { AcpAgentHost } from "@/Application/Agents/Acp/Models/AcpAgentHost";

import type { DocumentAgentRuntimeDependencies } from "./DocumentAgentRuntimeDependencies";

export interface AcpDocumentAgentRunnerDependencies extends DocumentAgentRuntimeDependencies
{
  /** Started by the first turn when ACP mode did not start it. */
  readonly acp: AcpAgentHost;
}
