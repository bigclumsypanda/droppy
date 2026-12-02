import type { McpImageOrigin } from "../Types/McpImageOrigin";
import type { McpImage } from "./McpImage";

export interface McpImageSource
{
  /** @throws {Error} With a message for the model when the file or frame is not there or is no picture. */
  image(origin: McpImageOrigin): Promise<McpImage>;
}
