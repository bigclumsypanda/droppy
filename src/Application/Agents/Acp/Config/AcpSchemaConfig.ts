import type { JsonSchemaValidator, jsonSchemaValidator } from "@modelcontextprotocol/server";

/**
 * Accepts every input: Droppy's tool executor validates each call itself, and the MCP library's default validator
 * compiles schemas into code, which the release CSP does not allow.
 */
export const ACCEPT_AS_IS: jsonSchemaValidator = {
  getValidator<T>(): JsonSchemaValidator<T>
  {
    return (input: unknown) => ({ valid: true, data: input as T, errorMessage: undefined });
  },
};
