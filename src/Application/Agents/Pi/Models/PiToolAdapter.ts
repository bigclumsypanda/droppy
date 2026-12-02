import type { AgentTool } from "@earendil-works/pi-agent-core";
import type { ImageContent, TextContent } from "@earendil-works/pi-ai";

import type { DroppyBoundTool } from "../../Interfaces/DroppyBoundTool";
import type { DroppyToolExecutor } from "../../Interfaces/DroppyToolExecutor";
import { ToolResultContentBuilder } from "../../Tools/ToolResultContentBuilder";
import type { DroppyToolOutcome } from "../../Types/DroppyToolOutcome";
import { PI_TOOL_LABELS } from "../Config/PiToolLabels";
import type { PiAgentTool } from "../Types/PiAgentTool";
import { PiToolArgumentNormalizer } from "./PiToolArgumentNormalizer";

/**
 * Execution goes straight to the in-process `DroppyToolExecutor`: revision-safe transactions, idempotency and Undo are
 * identical to the human edit path.
 */
export class PiToolAdapter
{
  static toAgentTools(tools: readonly DroppyBoundTool[], executor: DroppyToolExecutor): readonly PiAgentTool[]
  {
    return tools.map((tool) => PiToolAdapter.toAgentTool(tool, executor));
  }

  private static toAgentTool(tool: DroppyBoundTool, executor: DroppyToolExecutor): AgentTool
  {
    return {
      name: tool.name,
      label: PI_TOOL_LABELS[tool.name] ?? tool.name,
      description: tool.description,
      // Pi validates plain JSON Schema with TypeBox's JSON-Schema-compatible checker.
      parameters: tool.inputSchema,
      prepareArguments: (args) => PiToolArgumentNormalizer.normalize(args, tool.inputSchema),
      ...(tool.kind === "mutation" ? { executionMode: "sequential" as const } : {}),
      execute: async (toolCallId, parameters, signal) => {
        const outcome = await executor.execute(tool.name, parameters, toolCallId, signal);

        if (!outcome.ok) {
          throw new Error(outcome.error);
        }

        return PiToolAdapter.success(outcome);
      },
    };
  }

  private static success(outcome: Extract<DroppyToolOutcome, { ok: true }>): {
    readonly content: (TextContent | ImageContent)[];
    readonly details: unknown;
    readonly terminate?: boolean;
  }
  {
    return {
      content: ToolResultContentBuilder.build(outcome).map((block) => ({ ...block })),
      details: outcome.summary === undefined ? {} : { summary: outcome.summary },
      ...(outcome.terminate === true ? { terminate: true } : {}),
    };
  }
}
