import type { ExperimentalFeatureId } from "@/Application/Preferences/Types/ExperimentalFeatureId";

import type { ExperimentalAgentContribution } from "../Interfaces/ExperimentalAgentContribution";

export const EXPERIMENTAL_AGENT_CONTRIBUTIONS: Readonly<Record<ExperimentalFeatureId, ExperimentalAgentContribution>> = {};

/** Whether or not its experiment is on. */
export const EXPERIMENTAL_AGENT_TOOL_NAMES: readonly string[] = Object.values<ExperimentalAgentContribution>(EXPERIMENTAL_AGENT_CONTRIBUTIONS).flatMap((contribution) => contribution.toolNames);

export const EXPERIMENTAL_AGENT_TOOL_SET: ReadonlySet<string> = new Set(EXPERIMENTAL_AGENT_TOOL_NAMES);
