import type { McpContentBlock } from "./McpContentBlock";
import type { McpKeptFiles } from "./McpKeptFiles";

export interface McpCallResult
{
  readonly isError: boolean;
  readonly content: readonly McpContentBlock[];
  readonly structuredContent: Readonly<Record<string, unknown>> | null;
  /** Absent when the result had no files. */
  readonly kept?: McpKeptFiles;
}
