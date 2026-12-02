import type { DroppyToolKind } from "../Types/DroppyToolKind";
import type { DroppyToolValidation } from "../Types/DroppyToolValidation";

/** No AI SDK types here. */
export interface DroppyToolDefinition
{
  readonly name: string;
  readonly kind: DroppyToolKind;
  readonly description: string;
  /** Plain JSON Schema (draft-07 style). */
  readonly inputSchema: Record<string, unknown>;
  readonly validate: (input: unknown) => DroppyToolValidation;
}
