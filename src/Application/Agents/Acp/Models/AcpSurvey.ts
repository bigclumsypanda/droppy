import type { AcpAgentDefinition } from "../Interfaces/AcpAgentDefinition";
import { AcpChoices } from "./AcpChoices";
import type { AcpConnection } from "./AcpConnection";

/**
 * What an agent offers is told only by a session: this one is opened as the agent starts and asks with a local command
 * that spends no tokens. Null without a folder to open it in, or when it failed (the first chat's session tells then).
 */
export class AcpSurvey
{
  static async run(connection: AcpConnection, agent: AcpAgentDefinition, folder: string | null): Promise<AcpChoices | null>
  {
    if (folder === null || folder.length === 0) {
      return null;
    }

    try {
      const own = agent.ownServers;
      const opened = await connection.openSession(folder, "", own?.meta ?? {});

      // Deleted afterwards, so it stays out of the agent's own history (`claude --resume`).
      if (own !== null) {
        void connection.prompt(opened.sessionId, [{ type: "text", text: own.survey }]).catch(() => undefined).finally(() => void connection.forget(opened.sessionId));
      }

      return AcpChoices.of(opened.options);
    } catch {
      return null;
    }
  }
}
