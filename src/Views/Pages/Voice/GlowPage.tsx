import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";

import type { OverlayPort } from "@/Application/Ports/Interfaces/OverlayPort";
import type { PlacedMark } from "@/Application/Ports/Interfaces/PlacedMark";
import { ScreenMarks } from "@/Views/Components/Voice/ScreenMarks";
import { cn } from "@/Views/Lib/Cn/cn";

const HIGHLIGHT_MS = 3600;

/**
 * The window lets every click through and is kept out of captures, so the user sees it and the agent does not. It draws
 * only while it has something to show: a hidden webview still counts itself visible and would keep animating.
 */
export function GlowPage({ overlay }: { readonly overlay: OverlayPort })
{
  const { t } = useTranslation("voice");
  const [controlling, setControlling] = useState(false);
  const [place, setPlace] = useState<{ readonly key: number; readonly x: number; readonly y: number; readonly width: number; readonly height: number } | null>(null);
  const [marks, setMarks] = useState<{ readonly key: number; readonly marks: readonly PlacedMark[] }>({ key: 0, marks: [] });

  useEffect(() => {
    let timer: number | null = null;

    const control = overlay.onDesktopControl((next) => {
      setControlling(next);

      if (!next) {
        setMarks({ key: Date.now(), marks: [] });
      }
    });

    // How long marks stay is the native side's to say (`overlay/marks.rs`: until the user has looked): it sends none then.
    const drawn = overlay.onMarks((next) => setMarks({ key: Date.now(), marks: next }));

    const lit = overlay.onHighlight((next) => {
      setPlace({ ...next, key: Date.now() });

      if (timer !== null) {
        window.clearTimeout(timer);
      }

      timer = window.setTimeout(() => setPlace(null), HIGHLIGHT_MS);
    });

    return () => {
      if (timer !== null) {
        window.clearTimeout(timer);
      }

      void control.then((unlisten) => unlisten());
      void drawn.then((unlisten) => unlisten());
      void lit.then((unlisten) => unlisten());
    };
  }, [overlay]);

  if (!controlling && place === null && marks.marks.length === 0) {
    return null;
  }

  return (
    <div className={cn("pointer-events-none fixed inset-0", controlling && "droppy-glow")} data-testid="control-glow">
      {controlling && (
        <p className="droppy-glass absolute top-3 left-1/2 -translate-x-1/2 rounded-full px-4 py-1.5 text-sm font-medium text-foreground shadow-lg">
          {t("floating.controlling")}
        </p>
      )}
      {place !== null && (
        <span
          key={place.key}
          className="droppy-highlight absolute rounded-lg"
          style={{ left: place.x - 6, top: place.y - 6, width: place.width + 12, height: place.height + 12 }}
          data-testid="control-highlight"
        />
      )}
      {marks.marks.length > 0 && <ScreenMarks key={marks.key} marks={marks.marks} />}
    </div>
  );
}
