import type { SessionConfigOption } from "@agentclientprotocol/sdk/unstable";

import type { AcpChoice } from "../Interfaces/AcpChoice";
import type { AcpChoiceKind } from "../Types/AcpChoiceKind";

export class AcpChoices
{
  private static readonly CATEGORIES: Readonly<Record<AcpChoiceKind, readonly string[]>> = {
    model: ["model"],
    effort: ["thought_level", "effort"],
  };

  private readonly choices: ReadonlyMap<AcpChoiceKind, AcpChoice>;

  private constructor(choices: ReadonlyMap<AcpChoiceKind, AcpChoice>)
  {
    this.choices = choices;
  }

  static none(): AcpChoices
  {
    return new AcpChoices(new Map());
  }

  static of(options: readonly SessionConfigOption[]): AcpChoices
  {
    const choices = new Map<AcpChoiceKind, AcpChoice>();

    for (const kind of Object.keys(AcpChoices.CATEGORIES) as AcpChoiceKind[]) {
      const option = options.find((candidate) => candidate.type === "select" && (AcpChoices.CATEGORIES[kind].includes(candidate.category ?? "") || candidate.id === kind));

      if (option?.type === "select") {
        const values = option.options.flatMap((entry) => ("options" in entry ? entry.options : [entry]));

        choices.set(kind, {
          configId: option.id,
          current: option.currentValue,
          options: values.map((value) => ({ value: value.value, name: value.name, ...(value.description === undefined || value.description === null ? {} : { description: value.description }) })),
        });
      }
    }

    return new AcpChoices(choices);
  }

  get(kind: AcpChoiceKind): AcpChoice | null
  {
    return this.choices.get(kind) ?? null;
  }

  /** Null when the agent offers no such choice. */
  currentName(kind: AcpChoiceKind): string | null
  {
    const choice = this.get(kind);

    return choice?.options.find((option) => option.value === choice.current)?.name ?? null;
  }

  /** Null when the agent does not offer it or it is chosen already. */
  wanted(kind: AcpChoiceKind, value: string | null): string | null
  {
    const choice = this.get(kind);

    if (choice === null || value === null || value === choice.current || !choice.options.some((option) => option.value === value)) {
      return null;
    }

    return value;
  }

  with(kind: AcpChoiceKind, value: string): AcpChoices
  {
    const choice = this.get(kind);

    if (choice === null) {
      return this;
    }

    return new AcpChoices(new Map([...this.choices, [kind, { ...choice, current: value }]]));
  }
}
