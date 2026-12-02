import { type KeyboardEvent, type PointerEvent, useRef } from "react";

import { SIDEBAR_CHATS_SHARE } from "@/Application/Preferences/Config/SidebarLayoutConfig";
import { cn } from "@/Views/Lib/Cn/cn";

export interface SidebarSplitHandleProps
{
  /** Percent of `height` the part above may take. */
  readonly share: number;
  /** CSS pixels; null until measured. */
  readonly height: number | null;
  readonly label: string;
  readonly onPreview: (share: number) => void;
  readonly onCommit: (share: number) => void;
}

export function SidebarSplitHandle(properties: SidebarSplitHandleProps)
{
  const { share, height } = properties;
  const drag = useRef<{ readonly from: number; readonly share: number; last: number } | null>(null);

  const shareAt = (clientY: number): number => {
    const start = drag.current;

    if (start === null || height === null || height <= 0) {
      return share;
    }

    return start.share + (clientY - start.from) / height * 100;
  };

  const press = (event: PointerEvent<HTMLDivElement>): void => {
    if (event.button !== 0) {
      return;
    }

    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { from: event.clientY, share, last: share };
    event.preventDefault();
  };

  const move = (event: PointerEvent<HTMLDivElement>): void => {
    if (drag.current === null) {
      return;
    }

    drag.current.last = shareAt(event.clientY);
    properties.onPreview(drag.current.last);
  };

  const release = (event: PointerEvent<HTMLDivElement>): void => {
    if (drag.current === null) {
      return;
    }

    const last = shareAt(event.clientY);

    drag.current = null;
    properties.onCommit(last);
  };

  const step = (event: KeyboardEvent<HTMLDivElement>): void => {
    const next = {
      ArrowUp: share - SIDEBAR_CHATS_SHARE.step,
      ArrowDown: share + SIDEBAR_CHATS_SHARE.step,
      Home: SIDEBAR_CHATS_SHARE.min,
      End: SIDEBAR_CHATS_SHARE.max,
    }[event.key];

    if (next !== undefined) {
      event.preventDefault();
      properties.onCommit(next);
    }
  };

  return (
    <div
      role="separator"
      aria-orientation="horizontal"
      aria-label={properties.label}
      aria-valuemin={SIDEBAR_CHATS_SHARE.min}
      aria-valuemax={SIDEBAR_CHATS_SHARE.max}
      aria-valuenow={Math.round(share)}
      tabIndex={0}
      className={cn(
        "relative h-px w-full shrink-0 cursor-row-resize touch-none bg-border transition-colors outline-none",
        "after:absolute after:inset-x-0 after:top-1/2 after:h-2 after:-translate-y-1/2",
        "hover:bg-ring/60 focus-visible:bg-ring data-[dragging=true]:bg-ring",
      )}
      data-dragging={drag.current !== null || undefined}
      data-testid="sidebar-chats-split"
      onPointerDown={press}
      onPointerMove={move}
      onPointerUp={release}
      onPointerCancel={release}
      onKeyDown={step}
    />
  );
}
