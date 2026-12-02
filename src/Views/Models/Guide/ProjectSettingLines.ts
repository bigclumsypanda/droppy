import { BUILT_IN_SKILLS } from "@/Application/Agents/Config/BuiltInSkills";
import { TOOL_SWITCH_GROUPS } from "@/Application/Agents/Config/ToolSwitchConfig";
import { BuiltInSkillSwitch } from "@/Application/Agents/Models/BuiltInSkillSwitch";

import type { SettingsFacts } from "./Interfaces/SettingsFacts";
import { SettingWords } from "./SettingWords";
import type { SettingLine } from "./Types/SettingLine";

/** The chat's project: its folder, its Security switches, its MCP servers, and the skills its chats get. */
export class ProjectSettingLines
{
  static lines(facts: SettingsFacts): readonly SettingLine[]
  {
    return [...ProjectSettingLines.place(facts), ProjectSettingLines.security(facts), ...ProjectSettingLines.servers(facts), ...ProjectSettingLines.skills(facts)];
  }

  private static place(facts: SettingsFacts): readonly SettingLine[]
  {
    const project = facts.project;
    const name = project === null || facts.home ? SettingWords.t("project:workspace.homeTitle") : project.name;
    const lines = [SettingWords.line("project", SettingWords.t("app:guide.project"), name)];

    return project?.folder === null || project === null ? lines : [...lines, SettingWords.line("project", SettingWords.t("app:guide.folder"), project.folder)];
  }

  private static security(facts: SettingsFacts): SettingLine
  {
    const off = new Set(facts.project?.agentConfiguration.disabledTools ?? []);
    const title = SettingWords.t("project:security.title");

    const groups = TOOL_SWITCH_GROUPS.map((group) => ({ group, tools: group.tools.filter((tool) => off.has(tool)) })).filter((entry) => entry.tools.length > 0).map((entry) =>
      SettingWords.t("app:guide.groupOff", {
        group: SettingWords.t(`project:security.groups.${entry.group.id}.title`),
        actions: entry.tools.map((tool) => SettingWords.t(`project:security.tools.${tool}`)).join(", "),
      })
    );

    return SettingWords.line("project", title, groups.length === 0 ? SettingWords.t("project:security.allOn") : SettingWords.t("app:guide.switchedOff", { actions: groups.join("; ") }));
  }

  private static servers(facts: SettingsFacts): readonly SettingLine[]
  {
    const title = SettingWords.t("project:workspace.serversTitle");
    const servers = facts.mcp?.servers ?? [];

    if (servers.length === 0) {
      return [SettingWords.line("project", title, SettingWords.t("project:workspace.noServers"))];
    }

    const muted = new Set(facts.project?.agentConfiguration.mutedMcpServers ?? []);

    return servers.map((server) =>
      SettingWords.line(
        "project",
        title,
        SettingWords.t(muted.has(server.serverId) ? "app:guide.serverMuted" : "app:guide.server", {
          name: server.displayName,
          status: SettingWords.t(`app:guide.status.${server.status}`),
          count: server.registeredToolCount,
        }),
      )
    );
  }

  private static skills(facts: SettingsFacts): readonly SettingLine[]
  {
    const title = SettingWords.t("project:workspace.skillsTitle");

    const builtIn = BUILT_IN_SKILLS.map((skill) =>
      SettingWords.line("project", title, SettingWords.t("app:guide.builtInSkill", { name: skill.name, state: SettingWords.onOff(BuiltInSkillSwitch.isOn(skill.name, facts.speech.skillsOff)) }))
    );

    const own = facts.skills.filter((skill) => !BUILT_IN_SKILLS.some((builtIn) => builtIn.name === skill.name)).map((skill) =>
      SettingWords.line(
        "project",
        title,
        SettingWords.t("app:guide.ownSkill", { name: skill.name, level: SettingWords.t(skill.scope === "project" ? "project:workspace.levelProject" : "project:workspace.levelGlobal") }),
      )
    );

    return [...builtIn, ...own];
  }
}
