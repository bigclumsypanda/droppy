import type { DroppyBoundTool } from "@/Application/Agents/Interfaces/DroppyBoundTool";
import type { ExperimentalAgentContribution } from "@/Application/Agents/Interfaces/ExperimentalAgentContribution";
import { ExperimentalAgentFeatures } from "@/Application/Agents/Models/ExperimentalAgentFeatures";
import type { ExperimentalFeaturesPreference } from "@/Application/Preferences/Interfaces/ExperimentalFeaturesPreference";
import { ExperimentalFeatureGate } from "@/Application/Preferences/Models/ExperimentalFeatureGate";
import type { ExperimentalFeatureId } from "@/Application/Preferences/Types/ExperimentalFeatureId";

export const PROBE_TOOL: DroppyBoundTool = {
  name: "trace_probe",
  kind: "read",
  description: "Experimental probe.",
  inputSchema: { type: "object", properties: {} },
  validate: () => ({ ok: true, value: {} }),
  handle: () => Promise.resolve({ ok: true, summary: "traced" }),
};

const PROBE: ExperimentalAgentContribution = { toolNames: [PROBE_TOOL.name], instructions: "# Probe guidance", createTools: () => [PROBE_TOOL] };

/** This build offers no experiment, so the probe stands in for one the registry does not know. */
const PROBE_ID = "probe" as unknown as ExperimentalFeatureId;

export function experimentalProbeFeatures(): { readonly experiments: ExperimentalAgentFeatures; readonly toggle: (enabled: boolean) => void }
{
  let switches: ExperimentalFeaturesPreference = {};
  const contributions = { [PROBE_ID]: PROBE } as Record<ExperimentalFeatureId, ExperimentalAgentContribution>;
  const experiments = new ExperimentalAgentFeatures(new ExperimentalFeatureGate(() => switches), contributions);

  return {
    experiments,
    toggle: (enabled) => {
      switches = { [PROBE_ID]: enabled };
    },
  };
}
