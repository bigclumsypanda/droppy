import type { ChatToolFile } from "@/Application/Chat/Interfaces/ChatToolFile";

import type { AgentTurnReplay } from "../../Interfaces/AgentTurnReplay";
import type { SteeredMessage } from "../../Interfaces/SteeredMessage";
import type { PiAgentErrorCategory } from "../Types/PiAgentErrorCategory";

/** Free of Pi SDK types, so the chat runtime and tests share one vocabulary. */
export type PiAgentRunEvent =
  | { readonly type: "started" }
  | { readonly type: "text-delta"; readonly delta: string }
  | { readonly type: "reasoning-delta"; readonly delta: string }
  | {
    /** Before Pi starts executing it. */
    readonly type: "tool-call-delta";
    readonly toolCallId: string;
    readonly toolName: string;
    readonly input?: string;
    /** The model has finished writing the call. */
    readonly complete?: boolean;
  }
  | { readonly type: "tool-start"; readonly toolCallId: string; readonly toolName: string; readonly input?: string }
  | {
    readonly type: "tool-end";
    readonly toolCallId: string;
    readonly toolName: string;
    readonly isError: boolean;
    readonly output?: string;
    readonly summary?: string;
    /** Absent when unknown. */
    readonly mcpReadOnly?: boolean;
    readonly files?: readonly ChatToolFile[];
  }
  | {
    readonly type: "completed";
    readonly outcome: "completed" | "step-limit";
    readonly text: string;
    readonly steps: number;
    readonly toolCalls: number;
    readonly truncated: boolean;
    /** Uncached + cached input of the final request. */
    readonly inputTokens?: number;
    readonly outputTokens?: number;
  }
  | { readonly type: "cancelled"; readonly text: string; readonly steps: number; readonly toolCalls: number }
  | {
    /** They reached the agent right after its calls, before its next step. */
    readonly type: "steered";
    readonly messages: readonly SteeredMessage[];
  }
  | {
    readonly type: "retrying";
    readonly calls: readonly { readonly toolCallId: string; readonly toolName: string }[];
  }
  | {
    readonly type: "replay";
    readonly replay: AgentTurnReplay;
  }
  | {
    readonly type: "error";
    readonly category: PiAgentErrorCategory;
    readonly message: string;
    readonly retryable: boolean;
  };
