import { READ_SETTINGS_TOOL } from "../../Config/AgentToolNames";
import { GUIDE_SKILL } from "../../Config/BuiltInSkills";
import { SETTINGS_PAGES } from "../../Config/SettingsToolConfig";
import type { AppSettingsSource } from "../../Interfaces/AppSettingsSource";
import type { DroppyBoundTool } from "../../Interfaces/DroppyBoundTool";
import type { SettingsChat } from "../../Interfaces/SettingsChat";
import type { SettingsPage } from "../../Types/SettingsPage";
import { AgentToolValidation } from "../AgentToolValidation";

/** Droppy's guide's eyes on the app: what the user set, read at each call. A chat that had it keeps it declared; `isOn` refuses. */
export class SettingsTool
{
  static create(source: AppSettingsSource, chat: SettingsChat, isOn: () => boolean): DroppyBoundTool
  {
    return {
      ...AgentToolValidation.defineReadTool({
        name: READ_SETTINGS_TOOL,
        description:
          "The user's Droppy settings as they are now, by the page that holds them and where it is (ai: providers, this chat's model, ACP; project: its Security switches, MCP servers, skills). page narrows it to one. Read-only: the user changes them in the app.",
        inputSchema: AgentToolValidation.objectSchema({ page: { type: "string", enum: [...SETTINGS_PAGES] } }, []),
        validateFields: (input) => input["page"] === undefined || SettingsTool.isPage(input["page"]) ? null : `page must be one of: ${SETTINGS_PAGES.join(", ")}`,
      }),
      handle: async (input) => {
        if (!isOn()) {
          return { ok: false, error: `the user switched ${GUIDE_SKILL} off on the Skills page, and this tool with it` };
        }

        try {
          const page = SettingsTool.isPage(input["page"]) ? input["page"] : null;

          return { ok: true, summary: await source.report(page, chat) };
        } catch (error) {
          return { ok: false, error: error instanceof Error ? error.message : String(error) };
        }
      },
    };
  }

  private static isPage(value: unknown): value is SettingsPage
  {
    return SETTINGS_PAGES.some((page) => page === value);
  }
}
