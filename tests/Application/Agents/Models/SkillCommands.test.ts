import { describe, expect, it } from "vitest";

import { PromptCommandExpander } from "@/Application/Agents/Models/PromptCommandExpander";
import { SkillCommands } from "@/Application/Agents/Models/SkillCommands";

const skills = [
  { name: "weekly-report", description: "Write the weekly report.", path: "/site/.agents/skills/weekly-report/SKILL.md" },
  { name: "deploy", description: "Ship the site.", path: "/site/.agents/skills/deploy/SKILL.md" },
  { name: "review", description: "A skill named like Droppy's command.", path: "/site/.agents/skills/review/SKILL.md" },
];

describe("SkillCommands", () => {
  it("makes each skill a command, Droppy's own first, leaving out names a command already has", () => {
    const commands = SkillCommands.of(skills, ["deploy"]);

    expect(commands.map((command) => command.name)).toEqual(["droppy-guide", "droppy-setup", "droppy-computer-use", "weekly-report"]);
    expect(commands[3]).toMatchObject({ description: "Write the weekly report.", source: "skill" });
  });

  it("leaves out a built-in skill the user switched off, and a folder's skill named like it", () => {
    const commands = SkillCommands.of([...skills, { name: "droppy-guide", description: "A folder's own guide.", path: "/site/.agents/skills/droppy-guide/SKILL.md" }], [], [
      "droppy-guide",
      "droppy-setup",
    ]);

    expect(commands.map((command) => command.name)).toEqual(["droppy-setup", "droppy-computer-use", "weekly-report", "deploy"]);
  });

  it("asks the agent to read the skill and follow it for the words typed after it", async () => {
    const commands = SkillCommands.of(skills, []);

    await expect(PromptCommandExpander.expand("/weekly-report for Friday", commands, { folder: "/site", shell: null })).resolves.toBe(
      'The user asks you to use the skill "weekly-report". Before anything else, read /site/.agents/skills/weekly-report/SKILL.md with read_file, even when the task looks simple; then do what follows as the skill says.\n\nfor Friday',
    );

    await expect(PromptCommandExpander.expand("/droppy-setup connect GitHub", commands, { folder: "/site", shell: null })).resolves.toContain('call load_skill with name "droppy-setup"');
  });
});
