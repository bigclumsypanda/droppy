import { BUILT_IN_SKILLS, LOAD_SKILL_TOOL } from "../../Config/BuiltInSkills";
import type { DroppyBoundTool } from "../../Interfaces/DroppyBoundTool";
import { BuiltInSkillSwitch } from "../../Models/BuiltInSkillSwitch";
import type { DroppyToolOutcome } from "../../Types/DroppyToolOutcome";
import { AgentToolValidation } from "../AgentToolValidation";

/**
 * A folder's skill is read with read_file. Every name stays in the schema, so a chat's declared tools hold when the user
 * switches a skill off (`off`, read at each call); the call is refused instead.
 */
export class BuiltInSkillTool
{
  static create(off: () => readonly string[] = () => []): DroppyBoundTool
  {
    const names = BUILT_IN_SKILLS.map((skill) => skill.name);

    return {
      ...AgentToolValidation.defineReadTool({
        name: LOAD_SKILL_TOOL,
        description: "Read the instructions of one of Droppy's built-in skills (listed under # Skills as built in). Follow them.",
        inputSchema: AgentToolValidation.objectSchema({ name: { type: "string", enum: names, description: "The skill's name." } }, ["name"]),
        validateFields: (input) => names.includes(String(input["name"])) ? null : `name must be one of: ${names.join(", ")}`,
      }),
      handle: (input): Promise<DroppyToolOutcome> => {
        const skill = BUILT_IN_SKILLS.find((candidate) => candidate.name === input["name"]);

        if (skill === undefined) {
          return Promise.resolve({ ok: false, error: "no such built-in skill" });
        }

        if (!BuiltInSkillSwitch.isOn(skill.name, off())) {
          return Promise.resolve({ ok: false, error: `the user switched the skill ${skill.name} off on the Skills page; do without it` });
        }

        return Promise.resolve({ ok: true, summary: skill.body });
      },
    };
  }
}
