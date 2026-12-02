import { LOCKED_TOOLS, SWITCHED_PARTS, TOOL_SWITCH_GROUPS } from "../Config/ToolSwitchConfig";

/**
 * Not a bare "no", which makes the agent give up: it says what is not available and what is (the rest of the same
 * permission still on, else the rest of the same area), so the agent goes on with that.
 */
export class ToolSwitchAdvice
{
  private static readonly NOTHING_ELSE = "Nothing else of this kind is on: do what you can without it, and tell the user in a word if it matters.";

  static refusal(name: string, isDisabled: (name: string) => boolean = () => false): string
  {
    const group = TOOL_SWITCH_GROUPS.find((candidate) => candidate.tools.includes(name));
    const usable = (tools: readonly string[]): readonly string[] => tools.filter((tool) => tool !== name && !LOCKED_TOOLS.has(tool) && !isDisabled(tool)).map((tool) => ToolSwitchAdvice.named(tool));
    let offered = group === undefined ? [] : usable(group.tools);

    if (offered.length === 0 && group !== undefined) {
      offered = usable(TOOL_SWITCH_GROUPS.filter((candidate) => candidate.area === group.area).flatMap((candidate) => candidate.tools));
    }

    const instead = offered.length > 0 ? `Do not give up on the task: try what is available instead: ${offered.join(", ")}.` : ToolSwitchAdvice.NOTHING_ELSE;

    return `${ToolSwitchAdvice.named(name)} is not available here (the user switched it off in Security settings). ${instead}`;
  }

  /** A part of a tool by how it is used. */
  private static named(name: string): string
  {
    return SWITCHED_PARTS[name] ?? name;
  }
}
