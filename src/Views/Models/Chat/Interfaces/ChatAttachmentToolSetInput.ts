import type { DocumentAgentTurnRequest } from "@/Application/Agents/Interfaces/DocumentAgentTurnRequest";

import type { DocumentAgentRuntimeDependencies } from "./DocumentAgentRuntimeDependencies";

export interface ChatAttachmentToolSetInput
{
  readonly dependencies: DocumentAgentRuntimeDependencies;
  readonly request: DocumentAgentTurnRequest;
}
