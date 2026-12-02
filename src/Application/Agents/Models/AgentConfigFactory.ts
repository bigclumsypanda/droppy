import { CHAT_AGENT_ID } from "../Config/AgentDefaults";
import { AGENT_NAME_MARK, VOICE_ROLE_INSTRUCTIONS } from "../Config/AgentInstructions";
import type { ChatAgentConfig } from "../Interfaces/ChatAgentConfig";

export class AgentConfigFactory
{
  static createChatAgent(name = "Droppy"): ChatAgentConfig
  {
    return {
      mode: "chat",
      agentId: CHAT_AGENT_ID,
      instructions: VOICE_ROLE_INSTRUCTIONS.replaceAll(AGENT_NAME_MARK, name.trim() || "Droppy"),
      // No step limit: the user stops a long task; a loop of failing calls stops itself.
      stepLimit: null,
    };
  }
}
