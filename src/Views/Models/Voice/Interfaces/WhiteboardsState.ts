import type { ShownWhiteboard } from "./ShownWhiteboard";
import type { Whiteboard } from "./Whiteboard";

export interface WhiteboardsState
{
  readonly whiteboards: readonly Whiteboard[];
  readonly shown: ShownWhiteboard;
  /** Null follows the conversation again. */
  readonly show: (whiteboardId: string | null) => void;
}
