import type { DroppyAgentStepRecord } from "@/Application/Agents/Interfaces/DroppyAgentStepRecord";

/** Transport runtimes have no SDK step records of their own. */
export class AgentStepRecords
{
  static build(stepText: ReadonlyMap<number, string>, stepToolCalls: ReadonlyMap<number, readonly DroppyAgentStepRecord["toolCalls"][number][]>): readonly DroppyAgentStepRecord[]
  {
    const numbers = new Set([...stepText.keys(), ...stepToolCalls.keys()]);

    return [...numbers]
      .sort((left, right) => left - right)
      .map((number) => ({
        stepNumber: number,
        text: stepText.get(number) ?? "",
        toolCalls: stepToolCalls.get(number) ?? [],
      }));
  }
}
