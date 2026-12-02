import { ImageOff } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import { cn } from "@/Views/Lib/Cn/cn";
import { DrawingDocument } from "@/Views/Models/Voice/DrawingDocument";
import { PictureDocument } from "@/Views/Models/Voice/PictureDocument";

/** The main window never loads remote images: the picture is drawn inside a whiteboard frame (`PictureDocument`). */
export function PictureFrame({ url, query = null, fit, alt = "", whiteboardFrame, className }: {
  readonly url: string | null;
  /** Used when there is no link or it does not load. */
  readonly query?: string | null;
  /** Shown in its place when the picture does not load. */
  readonly alt?: string;
  readonly fit: "contain" | "cover";
  readonly whiteboardFrame: (html: string) => Promise<string>;
  readonly className?: string;
})
{
  const document = useMemo(() => PictureDocument.of({ url, query, fit, alt }), [alt, fit, query, url]);

  // The picture document runs its own small search script; nothing else in it can.
  return <StagedFrame document={document} sandbox="allow-scripts" whiteboardFrame={whiteboardFrame} className={className} />;
}

/** The frame runs no script at all; `place` top keeps it under a card's heading. */
export function DrawingFrame({ svg, fit, place = "center", whiteboardFrame, className }: {
  readonly svg: string;
  readonly fit: "contain" | "cover";
  readonly place?: "center" | "top";
  readonly whiteboardFrame: (html: string) => Promise<string>;
  readonly className?: string;
})
{
  const document = useMemo(() => svg.includes("<svg") ? DrawingDocument.of(svg, fit, place) : null, [fit, place, svg]);

  return <StagedFrame document={document} sandbox="" whiteboardFrame={whiteboardFrame} className={className} />;
}

/** Still to the pointer: its card or button takes the clicks. */
function StagedFrame({ document, sandbox, whiteboardFrame, className }: {
  readonly document: string | null;
  readonly sandbox: string;
  readonly whiteboardFrame: (html: string) => Promise<string>;
  readonly className?: string | undefined;
})
{
  const [staged, setStaged] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (document === null) {
      return;
    }

    let cancelled = false;

    whiteboardFrame(document).then((frame) => !cancelled && setStaged(frame), () => !cancelled && setFailed(true));

    return () => {
      cancelled = true;
    };
  }, [document, whiteboardFrame]);

  if (document === null || failed) {
    return (
      <div className={cn("grid place-items-center bg-muted/40 text-muted-foreground", className)} aria-hidden="true">
        <ImageOff className="size-5" />
      </div>
    );
  }

  return (
    <div className={cn("relative overflow-hidden bg-muted/30", className)}>
      {staged === null && <div className="absolute inset-0 animate-pulse bg-muted/50" aria-hidden="true" />}
      {staged !== null && (
        <iframe
          title=""
          aria-hidden="true"
          tabIndex={-1}
          src={staged}
          sandbox={sandbox}
          referrerPolicy="no-referrer"
          className="pointer-events-none absolute inset-0 size-full border-0 duration-500 animate-in fade-in-0"
        />
      )}
    </div>
  );
}
