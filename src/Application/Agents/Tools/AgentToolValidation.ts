import type { DroppyToolDefinition } from "../Interfaces/DroppyToolDefinition";
import type { DroppyToolKind } from "../Types/DroppyToolKind";
import { AgentToolInputGuard } from "./AgentToolInputGuard";

/** Runs before any domain handler; input schemas are a transport convenience, not a permission check. */
export class AgentToolValidation
{
  static isRecord(value: unknown): value is Record<string, unknown>
  {
    return typeof value === "object" && value !== null && !Array.isArray(value);
  }

  static nonEmptyString(value: unknown): value is string
  {
    return typeof value === "string" && value.trim().length > 0;
  }

  static optionalNonEmptyString(input: Record<string, unknown>, field: string): string | null
  {
    const value = input[field];

    if (value === undefined) {
      return null;
    }

    if (!AgentToolValidation.nonEmptyString(value)) {
      return `${field} must be a non-empty string`;
    }

    return null;
  }

  static defineTool<Name extends string>(definition: {
    readonly name: Name;
    readonly description: string;
    readonly inputSchema: Record<string, unknown>;
    readonly validateFields: (input: Record<string, unknown>) => string | null;
  }): DroppyToolDefinition & { readonly name: Name }
  {
    return AgentToolValidation.build(definition, "mutation");
  }

  /** Always classified as `read`. */
  static defineReadTool<Name extends string>(definition: {
    readonly name: Name;
    readonly description: string;
    readonly inputSchema: Record<string, unknown>;
    readonly validateFields: (input: Record<string, unknown>) => string | null;
  }): DroppyToolDefinition & { readonly name: Name }
  {
    return AgentToolValidation.build(definition, "read");
  }

  private static build<Name extends string>(definition: {
    readonly name: Name;
    readonly description: string;
    readonly inputSchema: Record<string, unknown>;
    readonly validateFields: (input: Record<string, unknown>) => string | null;
  }, kind: DroppyToolKind): DroppyToolDefinition & { readonly name: Name }
  {
    return {
      name: definition.name,
      kind,
      description: definition.description,
      inputSchema: definition.inputSchema,
      validate: (input: unknown) => {
        const record = AgentToolInputGuard.validateRecord(definition.name, input);

        if (typeof record === "string") {
          return AgentToolInputGuard.fail(record);
        }

        const fieldError = definition.validateFields(record);

        if (fieldError !== null) {
          return AgentToolInputGuard.fail(`${definition.name}: ${fieldError}`);
        }

        return { ok: true, value: record };
      },
    };
  }

  static objectSchema(properties: Record<string, unknown>, required: readonly string[] = []): Record<string, unknown>
  {
    return {
      type: "object",
      properties,
      required: [...required],
      additionalProperties: false,
    };
  }
}
