import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import type { WorkspacePort } from "@/Application/Ports/Interfaces/WorkspacePort";
import { MediaKinds } from "@/Application/Workspace/Models/MediaKinds";
import { FileGlyph, FolderGlyph } from "@/Views/Components/Projects/FileGlyphs";
import { cn } from "@/Views/Lib/Cn/cn";

const THUMBNAIL_BYTES = 4 * 1024 * 1024;

export function FolderTile(properties: {
  readonly name: string;
  readonly kind: "file" | "dir";
  readonly size: number;
  readonly path: string;
  readonly port: WorkspacePort;
  readonly selected: boolean;
  readonly onSelect: () => void;
  readonly onOpen: () => void;
})
{
  const { name, kind, size, path, port, selected } = properties;
  const { t } = useTranslation("project");
  const media = kind === "file" ? MediaKinds.of(name) : null;
  const picture = media?.kind === "image" && media.mediaType !== "image/svg+xml" && size <= THUMBNAIL_BYTES;
  const thumbnail = useThumbnail(picture ? path : null, media?.mediaType ?? "", port);
  const extension = kind === "file" && name.includes(".") ? name.split(".").pop()! : null;

  return (
    <li className="min-w-0">
      <button
        type="button"
        ref={thumbnail.ref}
        className={cn(
          "group/tile flex w-full flex-col items-center gap-1.5 rounded-lg border border-transparent px-1.5 pt-2 pb-1.5 text-center outline-none transition-colors duration-150 hover:bg-accent/60 focus-visible:ring-2 focus-visible:ring-ring",
          selected && "border-primary/30 bg-primary/10 hover:bg-primary/15",
        )}
        title={kind === "file" ? `${name} · ${FolderTile.size(size)}` : name}
        onClick={properties.onSelect}
        onDoubleClick={properties.onOpen}
        onKeyDown={(event) => {
          if (event.key === "Enter") {
            properties.onOpen();
          }
        }}
        aria-label={kind === "dir" ? t("files.folderLabel", { name }) : t("files.fileLabel", { name })}
      >
        <span className="grid h-16 w-full place-items-center">
          {kind === "dir" && <FolderGlyph className="transition-transform duration-150 group-hover/tile:scale-105" />}
          {kind === "file" && thumbnail.url !== null && <img src={thumbnail.url} alt="" className="max-h-16 max-w-full rounded-sm object-contain shadow-sm" />}
          {kind === "file" && thumbnail.url === null && <FileGlyph extension={extension} className="transition-transform duration-150 group-hover/tile:scale-105" />}
        </span>
        <span className="line-clamp-2 w-full text-xs leading-4 break-words text-foreground/90">{name}</span>
      </button>
    </li>
  );
}

FolderTile.size = (bytes: number): string => {
  if (bytes < 1024) {
    return `${bytes} B`;
  }

  return bytes < 1024 * 1024 ? `${(bytes / 1024).toFixed(1)} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`;
};

/** Read when its tile first comes into view and released when the tile goes. */
function useThumbnail(path: string | null, mediaType: string, port: WorkspacePort): { readonly ref: (node: HTMLElement | null) => void; readonly url: string | null }
{
  const [node, setNode] = useState<HTMLElement | null>(null);
  const [url, setUrl] = useState<string | null>(null);
  const made = useRef<string | null>(null);

  useEffect(() => {
    if (path === null || node === null) {
      return;
    }

    let cancelled = false;

    const observer = new IntersectionObserver((seen) => {
      if (!seen.some((entry) => entry.isIntersecting)) {
        return;
      }

      observer.disconnect();

      void port.readWorkspaceBytes(path).then((bytes) => {
        if (cancelled) {
          return;
        }

        made.current = URL.createObjectURL(new Blob([bytes as Uint8Array<ArrayBuffer>], { type: mediaType }));
        setUrl(made.current);
      }).catch(() => undefined);
    });

    observer.observe(node);

    return () => {
      cancelled = true;
      observer.disconnect();

      if (made.current !== null) {
        URL.revokeObjectURL(made.current);
        made.current = null;
      }
    };
  }, [mediaType, node, path, port]);

  return { ref: setNode, url };
}
