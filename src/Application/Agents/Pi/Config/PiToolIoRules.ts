/** Dropped before schema validation when a model sends them anyway, so a guessed revision never causes a false conflict. */
export const PI_RUNTIME_OWNED_ARGUMENTS: ReadonlySet<string> = new Set(["operationId", "operation_id", "baseRevision", "base_revision", "expectedRevision", "expected_revision"]);

export const PI_ARGUMENT_WORD_SEPARATOR = /[_-]+([a-zA-Z0-9])/g;
