import type { DroppyToolHandler } from "../Types/DroppyToolHandler";
import type { DroppyToolDefinition } from "./DroppyToolDefinition";

export interface DroppyBoundTool extends DroppyToolDefinition
{
  readonly handle: DroppyToolHandler;
}
