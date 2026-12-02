import { useEffect, useRef } from "react";

import type { CompanionLook } from "@/Application/Preferences/Interfaces/CompanionLook";
import { cn } from "@/Views/Lib/Cn/cn";
import type { CompanionThumbnails } from "@/Views/Models/Voice/CompanionThumbnails";
import { COMPANION_THUMBNAILS as PICTURE } from "@/Views/Models/Voice/Config/CompanionThumbnailConfig";
import type { CompanionPalette } from "@/Views/Models/Voice/Interfaces/CompanionPalette";

export function CompanionOptionTile({ label, title = label, look, selected, toggle = false, painter, palette, onPick, onTry }: {
  readonly label: string;
  /** The tooltip; the label by default. */
  readonly title?: string;
  readonly look: CompanionLook;
  readonly selected: boolean;
  readonly toggle?: boolean;
  readonly painter: CompanionThumbnails;
  readonly palette: CompanionPalette;
  readonly onPick: () => void;
  readonly onTry: (trying: boolean) => void;
})
{
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  // After every render the painter is told what the tile shows; it draws nothing for a tile that shows it already
  // (pointing at tiles re-renders them all), and a picture made once is never drawn again.
  useEffect(() => {
    if (canvasRef.current !== null) {
      painter.show(canvasRef.current, look, palette);
    }
  });

  return (
    <button
      type="button"
      {...(toggle ? { "aria-pressed": selected } : { role: "radio", "aria-checked": selected })}
      title={title}
      className={cn(
        "flex min-w-0 flex-col items-center gap-1 rounded-xl border bg-background/60 px-1.5 pt-1.5 pb-2 text-xs outline-none transition-[background-color,border-color,box-shadow] duration-150 hover:bg-accent hover:text-accent-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 motion-reduce:transition-none",
        selected && "border-primary bg-accent text-accent-foreground ring-2 ring-primary/35",
      )}
      onClick={onPick}
      onPointerEnter={() => onTry(true)}
      onPointerLeave={() => onTry(false)}
      onFocus={() => onTry(true)}
      onBlur={() => onTry(false)}
    >
      <canvas ref={canvasRef} aria-hidden="true" width={PICTURE.pixels} height={PICTURE.pixels} className="block" style={{ width: PICTURE.size, height: PICTURE.size }} />
      <span className={cn("max-w-full truncate font-medium", !selected && "text-muted-foreground")}>{label}</span>
    </button>
  );
}
