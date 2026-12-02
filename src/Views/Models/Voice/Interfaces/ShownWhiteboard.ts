import type { Whiteboard } from "./Whiteboard";

export interface ShownWhiteboard
{
  readonly whiteboard: Whiteboard | null;
  /** A request is out and nothing new is shown yet: the last whiteboard stays, grayed. */
  readonly dimmed: boolean;
  readonly pinned: boolean;
}
