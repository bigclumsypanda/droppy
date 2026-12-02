/**
 * Droppy's own agent (Pi, in the webview) or an ACP agent while ACP mode is on; each turn takes the one the mode names
 * when it starts.
 */

import type { DocumentAgentRunner } from "@/Application/Agents/Interfaces/DocumentAgentRunner";
import { SwitchingAgentRunner } from "@/Application/Agents/Models/SwitchingAgentRunner";
import type { AcpDocumentAgentRunnerDependencies } from "../Interfaces/AcpDocumentAgentRunnerDependencies";
import type { PiDocumentAgentRunnerDependencies } from "../Interfaces/PiDocumentAgentRunnerDependencies";
import { createAcpDocumentAgentRunner } from "./AcpDocumentAgentRunner";
import { createPiDocumentAgentRunner } from "./PiDocumentAgentRunner";

export function createDocumentAgentRuntime(
  dependencies: PiDocumentAgentRunnerDependencies & Partial<Pick<AcpDocumentAgentRunnerDependencies, "acp">> & { readonly acpOn?: () => boolean },
): DocumentAgentRunner
{
  const pi = createPiDocumentAgentRunner(dependencies);
  const { acp, acpOn } = dependencies;

  if (acp === undefined || acpOn === undefined) {
    return pi;
  }

  return new SwitchingAgentRunner({ pi, acp: createAcpDocumentAgentRunner({ ...dependencies, acp }) }, () => (acpOn() ? "acp" : "pi"));
}
