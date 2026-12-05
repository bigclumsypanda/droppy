import { type KeyboardEvent, type PointerEvent, useRef, useState } from "react";

import { cn } from "@/Views/Lib/Cn/cn";
import { INSPECTOR_LIST_HEIGHT } from "@/Views/Models/Voice/Config/InspectorConfig";

export function InspectorResizeHandle({ height, shown, label, onPreview, onCommit }: {
  readonly height: number;
  readonly shown: () => number | null;
  readonly label: string;
  readonly onPreview: (height: number) => void;
  readonly onCommit: (height: number) => void;
})
{
  const drag = useRef<{ readonly from: number; readonly height: number } | null>(null);
  const [dragging, setDragging] = useState(false);

  const heightAt = (clientY: number): number => drag.current === null ? height : drag.current.height + clientY - drag.current.from;

  const press = (event: PointerEvent<HTMLDivElement>): void => {
    if (event.button !== 0) {
      return;
    }

    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { from: event.clientY, height: Math.min(height, shown() ?? height) };
    setDragging(true);
    event.preventDefault();
  };

  const move = (event: PointerEvent<HTMLDivElement>): void => {
    if (drag.current !== null) {
      onPreview(heightAt(event.clientY));
    }
  };

  const release = (event: PointerEvent<HTMLDivElement>): void => {
    if (drag.current === null) {
      return;
    }

    const last = heightAt(event.clientY);

    drag.current = null;
    setDragging(false);
    onCommit(last);
  };

  const step = (event: KeyboardEvent<HTMLDivElement>): void => {
    const next = {
      ArrowUp: Math.min(height, shown() ?? height) - INSPECTOR_LIST_HEIGHT.step,
      ArrowDown: height + INSPECTOR_LIST_HEIGHT.step,
      Home: INSPECTOR_LIST_HEIGHT.min,
      End: INSPECTOR_LIST_HEIGHT.max,
    }[event.key];

    if (next !== undefined) {
      event.preventDefault();
      onCommit(next);
    }
  };

  return (
    <div
      role="separator"
      aria-orientation="horizontal"
      aria-label={label}
      aria-valuemin={INSPECTOR_LIST_HEIGHT.min}
      aria-valuemax={INSPECTOR_LIST_HEIGHT.max}
      aria-valuenow={Math.round(height)}
      tabIndex={0}
      className={cn(
        "relative h-px w-full shrink-0 cursor-row-resize touch-none bg-border transition-colors outline-none",
        "after:absolute after:inset-x-0 after:top-1/2 after:h-2 after:-translate-y-1/2",
        "hover:bg-ring/60 focus-visible:bg-ring data-[dragging=true]:bg-ring",
      )}
      data-dragging={dragging || undefined}
      data-testid="inspector-resize"
      onPointerDown={press}
      onPointerMove={move}
      onPointerUp={release}
      onPointerCancel={release}
      onKeyDown={step}
    />
  );
}
