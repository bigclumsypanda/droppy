import type { ExperimentalFeatureGate } from "@/Application/Preferences/Models/ExperimentalFeatureGate";
import type { ExperimentalFeatureId } from "@/Application/Preferences/Types/ExperimentalFeatureId";

import { EXPERIMENTAL_AGENT_CONTRIBUTIONS } from "../Config/ExperimentalAgentContributions";
import type { DroppyBoundTool } from "../Interfaces/DroppyBoundTool";
import type { ExperimentalAgentContribution } from "../Interfaces/ExperimentalAgentContribution";
import type { ExperimentalToolSetContext } from "../Types/ExperimentalToolSetContext";

/**
 * Tool lists are resolved when a run starts, so a tool bound before its experiment was switched off still refuses to
 * run. A toggle changes the system prompt, so the next run misses the prompt cache once.
 */
export class ExperimentalAgentFeatures
{
  private readonly gate: ExperimentalFeatureGate;
  private readonly contributions: Readonly<Record<ExperimentalFeatureId, ExperimentalAgentContribution>>;

  constructor(gate: ExperimentalFeatureGate, contributions = EXPERIMENTAL_AGENT_CONTRIBUTIONS)
  {
    this.gate = gate;
    this.contributions = contributions;
  }

  tools(context: ExperimentalToolSetContext): readonly DroppyBoundTool[]
  {
    return this.enabled().flatMap(([id, contribution]) => contribution.createTools(context).map((tool) => this.guarded(id, tool)));
  }

  instructions(): readonly string[]
  {
    return this.enabled().flatMap(([, contribution]) => contribution.instructions === null ? [] : [contribution.instructions]);
  }

  private enabled(): readonly (readonly [ExperimentalFeatureId, ExperimentalAgentContribution])[]
  {
    return this.entries().filter(([id]) => this.gate.isEnabled(id));
  }

  private entries(): readonly (readonly [ExperimentalFeatureId, ExperimentalAgentContribution])[]
  {
    return (Object.keys(this.contributions) as ExperimentalFeatureId[]).map((id) => [id, this.contributions[id]] as const);
  }

  private guarded(id: ExperimentalFeatureId, tool: DroppyBoundTool): DroppyBoundTool
  {
    return {
      ...tool,
      handle: async (input, context) => {
        if (!this.gate.isEnabled(id)) {
          return { ok: false, error: `${tool.name} belongs to a feature that is switched off; ask the user to switch it on on the Agent page` };
        }

        return tool.handle(input, context);
      },
    };
  }
}
