import type { DroppyBoundTool } from "../../Interfaces/DroppyBoundTool";
import type { AcpAgentDefinition } from "../Interfaces/AcpAgentDefinition";

/**
 * The agent is not offered Droppy tools whose work it does itself, so it never has two ways to do one thing; work the
 * user switched off for Droppy is switched off in its own tools too.
 */
export class AcpToolScope
{
  static offered(definitions: readonly DroppyBoundTool[], agent: AcpAgentDefinition): readonly DroppyBoundTool[]
  {
    return definitions.filter((definition) => !agent.replaces.includes(definition.name));
  }

  static disallowed(agent: AcpAgentDefinition, switchedOff: ReadonlySet<string>): readonly string[]
  {
    return [...new Set([...switchedOff].flatMap((name) => agent.switchedWith[name] ?? []))].sort();
  }

  /** For an agent that reads the same servers itself. */
  static muted(agent: AcpAgentDefinition, servers: readonly string[]): readonly string[]
  {
    const tools = agent.ownServers?.tools;

    return tools === undefined ? [] : servers.map((server) => tools(server)).sort();
  }
}
