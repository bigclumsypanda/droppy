import type { McpImageEncoding } from "../Types/McpImageEncoding";
import type { McpImageOrigin } from "../Types/McpImageOrigin";

export interface McpImageReference
{
  readonly origin: McpImageOrigin;
  /** Null: the argument's schema decides (`McpImageFields.encodingFor`). */
  readonly encoding: McpImageEncoding | null;
}
