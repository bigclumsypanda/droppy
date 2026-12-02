import { AGENT_ACTIVITY_OF_TOOL, AGENT_ACTIVITY_OF_VERB } from "./Config/AgentActivityConfig";
import type { AgentActivityKind } from "./Types/AgentActivityKind";

/** Its own word, else the first verb in its name (`mcp_blender_get_scene_info` is reading), else `using`. */
export class ToolActivityGuess
{
  static of(toolName: string): AgentActivityKind
  {
    const own = AGENT_ACTIVITY_OF_TOOL[toolName];

    if (own !== undefined) {
      return own;
    }

    const words = toolName.replace(/([a-z])([A-Z])/gu, "$1_$2").toLowerCase().split(/[^a-z]+/u);
    const verb = words.find((word) => Object.hasOwn(AGENT_ACTIVITY_OF_VERB, word));

    return verb === undefined ? "using" : AGENT_ACTIVITY_OF_VERB[verb] ?? "using";
  }
}
