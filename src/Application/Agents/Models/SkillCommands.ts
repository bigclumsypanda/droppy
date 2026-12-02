import { BUILT_IN_SKILLS, LOAD_SKILL_TOOL } from "../Config/BuiltInSkills";
import { RESERVED_COMMAND_NAMES } from "../Config/PromptCommands";
import type { PromptCommand } from "../Interfaces/PromptCommand";
import { BuiltInSkillSwitch } from "./BuiltInSkillSwitch";

/**
 * As Claude Code has them: `/weekly-report Friday` asks the agent to use that skill for the words that follow. A command
 * of the same name keeps it.
 */
export class SkillCommands
{
  /**
   * `path`: its `SKILL.md`; names `taken` are left out, and built-in skills switched `off`. A folder's skill named like a
   * built-in one stays out even then.
   */
  static of(skills: readonly { readonly name: string; readonly description: string; readonly path: string }[], taken: readonly string[], off: readonly string[] = []): readonly PromptCommand[]
  {
    const own = BuiltInSkillSwitch.on(off).map((skill) => ({ name: skill.name, description: skill.description, how: `call ${LOAD_SKILL_TOOL} with name "${skill.name}"` }));
    const folder = skills.filter((skill) => !BUILT_IN_SKILLS.some((builtIn) => builtIn.name === skill.name)).map((skill) => ({ ...skill, how: `read ${skill.path} with read_file` }));
    const names = new Set([...RESERVED_COMMAND_NAMES, ...taken]);

    return [...own, ...folder].filter((skill) => /^[A-Za-z0-9][\w-]*$/u.test(skill.name) && !names.has(skill.name)).map((skill) => ({
      name: skill.name,
      description: skill.description,
      template: `The user asks you to use the skill "${skill.name}". Before anything else, ${skill.how}, even when the task looks simple; then do what follows as the skill says.\n\n$ARGUMENTS`,
      source: "skill",
    }));
  }
}
