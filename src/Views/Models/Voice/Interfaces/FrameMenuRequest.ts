import type { CopyableText } from "./CopyableText";

/** Where in the frame's own pixels. */
export interface FrameMenuRequest extends CopyableText
{
  readonly x: number;
  readonly y: number;
}
