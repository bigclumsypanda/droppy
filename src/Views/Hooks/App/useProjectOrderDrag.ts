import { useCallback, useEffect, useRef, useState } from "react";

import type { ProjectOrderDrag } from "./Interfaces/ProjectOrderDrag";

/** A press becomes a drag after moving this far, so a click still opens and folds. */
const DRAG_THRESHOLD_PX = 4;

/**
 * On pointer events: the window takes native file drops, so HTML5 drag and drop never reaches the page on Windows. The
 * rows are found by `data-project-row`.
 */
export function useProjectOrderDrag(ids: readonly string[], onReorder: (ids: readonly string[]) => void): ProjectOrderDrag
{
  const [dragging, setDragging] = useState<string | null>(null);
  const [target, setTarget] = useState<number | null>(null);
  const press = useRef<{ id: string; y: number; moved: boolean } | null>(null);
  const suppressClick = useRef(false);
  const idsRef = useRef(ids);
  idsRef.current = ids;

  const indexAt = useCallback((y: number): number => {
    const rows = [...document.querySelectorAll<HTMLElement>("[data-project-row]")];

    const index = rows.findIndex((row) => {
      const box = row.getBoundingClientRect();

      return y < box.top + box.height / 2;
    });

    return index === -1 ? rows.length : index;
  }, []);

  useEffect(() => {
    const move = (event: PointerEvent): void => {
      const current = press.current;

      if (current === null) {
        return;
      }

      if (!current.moved && Math.abs(event.clientY - current.y) < DRAG_THRESHOLD_PX) {
        return;
      }

      current.moved = true;
      setDragging(current.id);
      setTarget(indexAt(event.clientY));
    };

    const up = (event: PointerEvent): void => {
      const current = press.current;
      press.current = null;

      if (current === null || !current.moved) {
        return;
      }

      suppressClick.current = true;
      const order = [...idsRef.current];
      const from = order.indexOf(current.id);
      const to = indexAt(event.clientY);
      setDragging(null);
      setTarget(null);

      if (from === -1) {
        return;
      }

      order.splice(from, 1);
      order.splice(to > from ? to - 1 : to, 0, current.id);

      if (order.some((id, index) => id !== idsRef.current[index])) {
        onReorder(order);
      }
    };

    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);

    return () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
    };
  }, [indexAt, onReorder]);

  const start = useCallback((id: string, event: React.PointerEvent) => {
    // Only a plain press on the row itself; its buttons stay buttons.
    if (event.button !== 0 || (event.target as HTMLElement).closest("button:not([data-project-handle]), [role=menuitem]") !== null) {
      return;
    }

    press.current = { id, y: event.clientY, moved: false };
  }, []);

  /** A click that ended a drag does not also open or fold the project. */
  const swallowClick = useCallback((event: React.MouseEvent) => {
    if (suppressClick.current) {
      suppressClick.current = false;
      event.preventDefault();
      event.stopPropagation();
    }
  }, []);

  return { dragging, target, start, swallowClick };
}
