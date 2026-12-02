import type { DroppyToolHandlerContext } from "../Interfaces/DroppyToolHandlerContext";
import type { DroppyToolInput } from "./DroppyToolInput";
import type { DroppyToolOutcome } from "./DroppyToolOutcome";

export type DroppyToolHandler = (input: DroppyToolInput, context: DroppyToolHandlerContext) => Promise<DroppyToolOutcome>;
