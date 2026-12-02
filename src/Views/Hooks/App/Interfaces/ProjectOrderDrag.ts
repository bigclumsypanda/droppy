import type { MouseEvent, PointerEvent } from "react";

export interface ProjectOrderDrag
{
  readonly dragging: string | null;
  /** The index the dragged row would land before. */
  readonly target: number | null;
  readonly start: (id: string, event: PointerEvent) => void;
  readonly swallowClick: (event: MouseEvent) => void;
}
