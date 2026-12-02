import { describe, expect, it } from "vitest";

import { DESKTOP_TOOL_NAMES, READ_SETTINGS_TOOL } from "@/Application/Agents/Config/AgentToolNames";
import { BUILT_IN_SKILLS } from "@/Application/Agents/Config/BuiltInSkills";
import { BuiltInSkillTool } from "@/Application/Agents/Tools/Skills/BuiltInSkillTool";
import { WorkspaceMcpConfig } from "@/Application/Workspace/Models/WorkspaceMcpConfig";
import { APP_RAIL_ITEMS } from "@/Views/Models/App/Config/AppRailItems";
import { i18n } from "@/Views/Translations";

const tool = BuiltInSkillTool.create();
const setup = BUILT_IN_SKILLS.find((skill) => skill.name === "droppy-setup");

describe("BuiltInSkillTool", () => {
  it("reads a built-in skill's instructions and refuses a name it does not have", async () => {
    expect(tool.validate({ name: "droppy-setup" }).ok).toBe(true);
    expect(tool.validate({ name: "made-up" }).ok).toBe(false);

    const outcome = await tool.handle({ name: "droppy-setup" }, {} as never);

    expect(outcome.ok && outcome.summary).toContain("# Setting up Droppy");
  });

  it("refuses the guide while the user has it switched off, read at each call, and keeps every name declared", async () => {
    let off: readonly string[] = ["droppy-guide"];
    const switched = BuiltInSkillTool.create(() => off);

    expect(switched.validate({ name: "droppy-guide" }).ok).toBe(true);
    expect(await switched.handle({ name: "droppy-guide" }, {} as never)).toMatchObject({ ok: false });

    off = [];

    const outcome = await switched.handle({ name: "droppy-guide" }, {} as never);

    expect(outcome.ok && outcome.summary).toContain("# Droppy's guide");
  });

  it("keeps a skill without a switch on, whatever is listed off", async () => {
    const outcome = await BuiltInSkillTool.create(() => ["droppy-setup"]).handle({ name: "droppy-setup" }, {} as never);

    expect(outcome.ok).toBe(true);
  });

  it("names in the guide every page of the rail and the tool that reads the settings", () => {
    const body = BUILT_IN_SKILLS.find((skill) => skill.name === "droppy-guide")?.body ?? "";

    for (const item of APP_RAIL_ITEMS) {
      expect(body).toContain(i18n.t(item.labelKey));
    }

    expect(body).toContain(`\`${READ_SETTINGS_TOOL}\``);
  });

  it("names in the computer-use skill only the screen tools and actions Droppy has", () => {
    const body = BUILT_IN_SKILLS.find((skill) => skill.name === "droppy-computer-use")?.body ?? "";
    const tools = new Set([...body.matchAll(/`(screen_[a-z]+|open_app)`/gu)].map((match) => match[1]));

    expect([...tools].sort()).toEqual([...DESKTOP_TOOL_NAMES].sort());

    for (const action of ["click", "double", "right", "hover", "focus", "set", "type", "toggle", "expand", "collapse", "select", "point"]) {
      expect(body).toContain(`\`${action}\``);
    }
  });

  it("gives .mcp.json examples Droppy reads as it says", () => {
    const examples = [...(setup?.body ?? "").matchAll(/```json\n([\s\S]*?)```/gu)].map((match) => match[1] ?? "");

    expect(examples.length).toBeGreaterThan(1);

    for (const example of examples) {
      const servers = WorkspaceMcpConfig.parse(example, { root: "C:/project", scope: "project", file: "C:/project/.mcp.json" });

      expect(servers.length).toBeGreaterThan(0);
      expect(servers.every((server) => server.problem === null)).toBe(true);
    }
  });
});
