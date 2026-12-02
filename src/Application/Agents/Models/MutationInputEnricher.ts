import type { DocumentToolExecutionHooks } from "../Interfaces/DocumentToolExecutionHooks";
import type { DroppyBoundTool } from "../Interfaces/DroppyBoundTool";
import { MutationOperationId } from "./MutationOperationId";

/** The model never tracks revision or idempotency metadata; values the caller supplied are kept. */
export class MutationInputEnricher
{
  static enrich(definition: DroppyBoundTool, input: unknown, hooks: DocumentToolExecutionHooks): unknown
  {
    if (definition.kind !== "mutation" || typeof input !== "object" || input === null || Array.isArray(input)) {
      return input;
    }

    const record: Record<string, unknown> = { ...input };

    if (record["baseRevision"] === undefined && hooks.currentRevision !== undefined) {
      record["baseRevision"] = hooks.currentRevision(record);
    }

    if (record["operationId"] === undefined) {
      record["operationId"] = MutationOperationId.derive(definition.name, record);
    }

    return record;
  }
}
