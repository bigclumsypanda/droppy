import type { AgentSetupStatus } from "./Interfaces/AgentSetupStatus";
import type { AgentSetupTopic } from "./Types/AgentSetupTopic";
import type { AppRailBadge } from "./Types/AppRailBadge";

export class AppRailStatus
{
  static badge(topic: AgentSetupTopic | undefined, status: AgentSetupStatus): AppRailBadge
  {
    switch (topic) {
      case "providers":
        return { kind: "dot", tone: status.readyProviders > 0 ? "ok" : "attention" };

      case "acp":
        return status.readyAcpAgents !== null && status.readyAcpAgents > 0 ? { kind: "dot", tone: "ok" } : null;

      case "skills":
        return status.skills > 0 ? { kind: "count", value: status.skills } : null;

      case "servers":
        return status.servers > 0 ? { kind: "count", value: status.servers } : null;

      default:
        return null;
    }
  }
}
