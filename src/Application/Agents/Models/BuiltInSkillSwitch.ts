import { BUILT_IN_SKILLS } from "../Config/BuiltInSkills";
import type { BuiltInSkill } from "../Interfaces/BuiltInSkill";

/** A built-in skill without a switch is always on; `off` is `SpeechPreference.skillsOff`. */
export class BuiltInSkillSwitch
{
  static on(off: readonly string[]): readonly BuiltInSkill[]
  {
    return BUILT_IN_SKILLS.filter((skill) => BuiltInSkillSwitch.isOn(skill.name, off));
  }

  static isOn(name: string, off: readonly string[]): boolean
  {
    const skill = BUILT_IN_SKILLS.find((candidate) => candidate.name === name);

    return skill !== undefined && (skill.switchable !== true || !off.includes(name));
  }
}
