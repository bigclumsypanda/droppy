import type { McpKeptFile } from "./McpKeptFile";

export interface McpKeptFiles
{
  readonly files: readonly McpKeptFile[];
  /** Why files were not kept (the project's file limits, another project opened meanwhile). */
  readonly problems: readonly string[];
}
