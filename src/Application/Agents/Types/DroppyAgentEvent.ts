import type { ChatToolFile } from "@/Application/Chat/Interfaces/ChatToolFile";
import type { ChatToolImagePreview } from "@/Application/Chat/Interfaces/ChatToolImagePreview";
import type { ProviderErrorDiagnostic } from "@/Application/Security/Interfaces/ProviderErrorDiagnostic";

import type { AgentTurnReplay } from "../Interfaces/AgentTurnReplay";
import type { DroppyAgentEventBase } from "../Interfaces/DroppyAgentEventBase";
import type { SteeredMessage } from "../Interfaces/SteeredMessage";
import type { DroppyGenerationOutcome } from "./DroppyGenerationOutcome";
import type { DroppyToolResultCategory } from "./DroppyToolResultCategory";

/** Reasoning deltas stay on their own channel. */
export type DroppyAgentEvent =
  | (DroppyAgentEventBase & {
    readonly type: "generation-started";
    readonly profileId: string;
    readonly modelId: string;
    /** Null for none. */
    readonly stepLimit: number | null;
  })
  | (DroppyAgentEventBase & {
    readonly type: "text-delta";
    readonly stepNumber: number;
    readonly delta: string;
  })
  | (DroppyAgentEventBase & {
    readonly type: "reasoning-delta";
    readonly stepNumber: number;
    readonly delta: string;
  })
  | (DroppyAgentEventBase & {
    /** Before execution starts. */
    readonly type: "tool-call-delta";
    readonly stepNumber: number;
    readonly toolName: string;
    readonly toolCallId: string;
    /** Bounded, redacted; partial JSON while streaming. */
    readonly input?: string;
    readonly complete?: boolean;
  })
  | (DroppyAgentEventBase & {
    readonly type: "tool-requested";
    readonly stepNumber: number;
    readonly toolName: string;
    readonly toolCallId: string;
    /** Bounded, redacted. */
    readonly input?: string;
  })
  | (DroppyAgentEventBase & {
    readonly type: "tool-validation-failed";
    readonly stepNumber: number;
    readonly toolName: string;
    readonly toolCallId: string;
    readonly reason: string;
  })
  | (DroppyAgentEventBase & {
    readonly type: "tool-execution-started";
    readonly stepNumber: number;
    readonly toolName: string;
    readonly toolCallId: string;
  })
  | (DroppyAgentEventBase & {
    readonly type: "tool-result";
    readonly stepNumber: number;
    readonly toolName: string;
    readonly toolCallId: string;
    readonly category: DroppyToolResultCategory;
    readonly durationMs: number;
    readonly summary?: string;
    /** Bounded, redacted. */
    readonly output?: string;
    /** Bounded, never artwork: lets the transcript show why a call failed. */
    readonly message?: string;
    /** Kept out of the text inspector. */
    readonly preview?: ChatToolImagePreview;
    /** A project MCP server's pictures and documents. */
    readonly files?: readonly ChatToolFile[];
  })
  | (DroppyAgentEventBase & {
    readonly type: "document-revision-changed";
    readonly toolName: string;
    readonly operationId: string;
    readonly previousRevision: number;
    readonly revision: number;
    /** Never raw SVG. */
    readonly summary?: string;
    /** Bounded. */
    readonly affectedIds?: readonly string[];
  })
  | (DroppyAgentEventBase & {
    readonly type: "generation-completed";
    readonly outcome: DroppyGenerationOutcome;
    readonly finalText: string;
    readonly steps: number;
    readonly toolCalls: number;
    readonly message?: string;
    /** The provider stopped on its output-token limit. */
    readonly truncated?: boolean;
    readonly inputTokens?: number;
    readonly outputTokens?: number;
  })
  | (DroppyAgentEventBase & {
    readonly type: "cancelled";
    readonly committedOperationIds: readonly string[];
  })
  | (DroppyAgentEventBase & {
    readonly type: "steered";
    readonly messages: readonly SteeredMessage[];
  })
  | (DroppyAgentEventBase & {
    readonly type: "turn-replay";
    readonly replay: AgentTurnReplay;
  })
  | (DroppyAgentEventBase & {
    readonly type: "provider-error";
    readonly diagnostic: ProviderErrorDiagnostic;
  });
