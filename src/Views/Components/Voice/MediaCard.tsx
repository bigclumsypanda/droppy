import { ExternalLink, FileQuestion } from "lucide-react";
import { useContext, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";

import { Button } from "@/Views/Components/Ui/button";
import type { WhiteboardMedia } from "@/Views/Models/Voice/Interfaces/WhiteboardMedia";
import type { WhiteboardItem } from "@/Views/Models/Voice/Types/WhiteboardItem";
import { WhiteboardWorkspaceContext } from "@/Views/Models/Voice/WhiteboardWorkspaceContext";

import { WhiteboardCard } from "./WhiteboardCards";

export function MediaCard({ item, order, className }: {
  readonly item: Extract<WhiteboardItem, { kind: "media" }>;
  readonly order: number;
  readonly className?: string;
})
{
  const { t } = useTranslation("voice");
  const workspace = useContext(WhiteboardWorkspaceContext);
  const [media, setMedia] = useState<WhiteboardMedia | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (workspace === null || item.path.length === 0) {
      return;
    }

    let cancelled = false;
    setFailed(false);

    workspace.media(item.path).then((next) => !cancelled && setMedia(next)).catch((error: unknown) => {
      console.warn("[droppy] a shown file could not be read", error);

      if (!cancelled) {
        setFailed(true);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [item.path, workspace]);

  const name = media?.name ?? item.path;
  const open = workspace === null ? null : (): void => void workspace.open(item.path).catch((error: unknown) => console.warn("[droppy] cannot open a file", error));

  return (
    <WhiteboardCard
      kind="media"
      heading={item.title ?? name}
      meta={media?.mediaType ?? null}
      order={order}
      className={className}
    >
      <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-3 p-3">
        {failed && <MediaNote text={t("whiteboard.fileUnreadable")} />}
        {!failed && media === null && <MediaNote text={t("whiteboard.loading")} />}
        {media !== null && <MediaBody media={media} label={item.caption ?? name} />}
        {open !== null && (media?.kind === "other" || media?.kind === "pdf" || failed) && (
          <Button type="button" variant="outline" size="sm" className="gap-1.5" onClick={open}>
            <ExternalLink aria-hidden="true" />
            {t("whiteboard.openFile")}
          </Button>
        )}
      </div>
      {item.caption !== null && <p className="shrink-0 border-t px-5 py-2 text-xs text-muted-foreground">{item.caption}</p>}
    </WhiteboardCard>
  );
}

function MediaBody({ media, label }: { readonly media: WhiteboardMedia; readonly label: string })
{
  switch (media.kind) {
    case "image":
      return <img src={media.url ?? ""} alt={label} className="max-h-[70vh] w-full flex-1 object-contain duration-500 animate-in fade-in-0" />;
    case "audio":
      return <audio src={media.url ?? ""} controls preload="metadata" className="w-full max-w-xl" aria-label={label} />;
    case "video":
      return <video src={media.url ?? ""} controls preload="metadata" className="max-h-[70vh] w-full flex-1 rounded-md bg-black" aria-label={label} />;
    case "text":
      return <pre className="max-h-[60vh] w-full flex-1 overflow-auto rounded-md bg-muted px-3 py-2 text-left font-mono text-xs whitespace-pre-wrap">{media.text}</pre>;
    case "pdf":
    case "other":
      return <MediaNote text={`${media.name}${media.size === null ? "" : ` · ${Math.max(1, Math.round(media.size / 1024))} KB`}`} />;
  }
}

function MediaNote({ text }: { readonly text: string })
{
  return (
    <div className="flex items-center gap-3 px-2 py-4 text-sm text-muted-foreground">
      <FileQuestion aria-hidden="true" className="size-5 shrink-0" />
      <span className="break-all">{text}</span>
    </div>
  );
}
