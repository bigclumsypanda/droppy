import { McpToolName } from "@/Application/Mcp/Models/McpToolName";

import {
  CHAT_ATTACHMENT_TOOL_SET,
  CHAT_INQUIRY_TOOL_SET,
  CLIPBOARD_TOOL,
  DESKTOP_TOOL_SET,
  FORBIDDEN_AGENT_TOOL_NAMES,
  FORBIDDEN_AGENT_TOOL_PATTERN,
  PROJECT_FILE_TOOL_SET,
  PROJECT_RESOURCE_TOOL_SET,
  READ_SETTINGS_TOOL,
  WATCH_SCREEN_TOOL,
  WORKSPACE_TOOL_SET,
} from "../Config/AgentToolNames";
import { EXPERIMENTAL_AGENT_TOOL_SET } from "../Config/ExperimentalAgentContributions";
import { PRESENTATION_TOOL_NAMES } from "../Config/PresentationToolConfig";

/**
 * Throws on anything outside Droppy's tool lists or matching the forbidden family. Namespaced remote MCP tools
 * (`mcp_<server>_<tool>`) are exempt from the family check: they run on a remote server and are gated by the project's
 * allow/deny lists.
 */
export class AgentToolAllowlist
{
  static assertNoForbidden(toolNames: readonly string[]): void
  {
    for (const name of toolNames) {
      if (McpToolName.isNamespaced(name)) {
        continue;
      }

      if (
        FORBIDDEN_AGENT_TOOL_NAMES.includes(name)
        || FORBIDDEN_AGENT_TOOL_PATTERN.test(name)
        || AgentToolAllowlist.isUnknown(name)
      ) {
        throw new Error(`tool '${name}' is not an allowed Droppy tool`);
      }
    }
  }

  private static isUnknown(name: string): boolean
  {
    return !PROJECT_RESOURCE_TOOL_SET.has(name)
      && !PRESENTATION_TOOL_NAMES.has(name)
      && !PROJECT_FILE_TOOL_SET.has(name)
      && !WORKSPACE_TOOL_SET.has(name)
      && !DESKTOP_TOOL_SET.has(name)
      && name !== WATCH_SCREEN_TOOL
      && name !== CLIPBOARD_TOOL
      && name !== READ_SETTINGS_TOOL
      && !CHAT_ATTACHMENT_TOOL_SET.has(name)
      && !CHAT_INQUIRY_TOOL_SET.has(name)
      && !EXPERIMENTAL_AGENT_TOOL_SET.has(name);
  }
}
