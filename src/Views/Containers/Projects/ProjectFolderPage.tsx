import { ArrowUp, FolderOpen, RefreshCw } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";

import type { WorkspaceListing } from "@/Application/Ports/Interfaces/WorkspaceListing";
import type { WorkspacePort } from "@/Application/Ports/Interfaces/WorkspacePort";
import { WorkspacePaths } from "@/Application/Workspace/Models/WorkspacePaths";
import { RuntimePlatform } from "@/Shared/Lib/Models/RuntimePlatform";
import { Button } from "@/Views/Components/Ui/button";
import { ScrollArea } from "@/Views/Components/Ui/scroll-area";

import { FolderTile } from "./FolderTile";

/** `.gitignore`'d entries are left out, dotfiles shown. Read again on Refresh and whenever the tab is shown. */
export function ProjectFolderPage(properties: { readonly folder: string | null; readonly port: WorkspacePort; readonly visible: boolean; readonly onError: (error: unknown) => void })
{
  const { folder, port, visible, onError } = properties;
  const { t } = useTranslation("project");
  const [path, setPath] = useState<string>("");
  const [listing, setListing] = useState<WorkspaceListing | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [generation, setGeneration] = useState(0);
  const current = folder === null ? null : WorkspacePaths.resolve(folder, folder, path === "" ? "." : path);

  useEffect(() => setPath(""), [folder]);

  useEffect(() => {
    if (current === null || !visible) {
      return;
    }

    let cancelled = false;
    setSelected(null);

    void port.listFolder(current, { depth: 1, limit: 2000 }).then((next) => {
      if (!cancelled) {
        setListing(next);
      }
    }).catch((error: unknown) => {
      if (!cancelled) {
        setListing({ entries: [], truncated: false });
        onError(error);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [current, generation, onError, port, visible]);

  const up = useCallback(() => setPath((before) => before.split("/").slice(0, -1).join("/")), []);

  const open = useCallback((name: string, kind: "file" | "dir") => {
    if (kind === "dir") {
      setPath((before) => before === "" ? name : `${before}/${name}`);
    } else if (current !== null) {
      void port.openPath(WorkspacePaths.resolve(current, current, name)).catch(onError);
    }
  }, [current, onError, port]);

  const entries = [...(listing?.entries ?? [])].sort((a, b) => Number(b.kind === "dir") - Number(a.kind === "dir") || a.path.localeCompare(b.path));

  return (
    <div className="flex h-full min-h-0 flex-col" data-testid="project-folder">
      <div className="mx-auto flex w-full max-w-6xl shrink-0 items-center gap-2 px-6 pt-3 pb-2">
        <Button type="button" variant="ghost" size="icon" className="size-8" disabled={path === ""} aria-label={t("files.up")} title={t("files.up")} onClick={up}>
          <ArrowUp aria-hidden="true" className="size-4" />
        </Button>
        <code className="min-w-0 flex-1 truncate font-mono text-xs text-muted-foreground" title={current ?? ""}>{current ?? "…"}</code>
        <Button type="button" variant="ghost" size="icon" className="size-8" aria-label={t("files.refresh")} title={t("files.refresh")} onClick={() => setGeneration((value) => value + 1)}>
          <RefreshCw aria-hidden="true" className="size-4" />
        </Button>
        <Button type="button" variant="ghost" size="sm" className="gap-1.5 text-xs" disabled={current === null} onClick={() => current !== null && void port.openPath(current).catch(onError)}>
          <FolderOpen aria-hidden="true" className="size-3.5" />
          {t(RuntimePlatform.isMac() ? "files.revealMac" : "files.reveal")}
        </Button>
      </div>
      <ScrollArea className="min-h-0 flex-1">
        {listing !== null && entries.length === 0 && <p className="px-6 py-10 text-center text-sm text-muted-foreground">{t("files.empty")}</p>}
        <ul className="mx-auto grid max-w-6xl grid-cols-[repeat(auto-fill,minmax(6.5rem,1fr))] gap-1 px-6 pb-6" aria-label={current ?? undefined}>
          {current !== null && entries.map((entry) => (
            <FolderTile
              key={entry.path}
              name={entry.path}
              kind={entry.kind}
              size={entry.size}
              path={WorkspacePaths.resolve(current, current, entry.path)}
              port={port}
              selected={selected === entry.path}
              onSelect={() => setSelected(entry.path)}
              onOpen={() => open(entry.path, entry.kind)}
            />
          ))}
        </ul>
        {listing?.truncated === true && <p className="px-6 pb-4 text-xs text-muted-foreground">{t("files.truncated")}</p>}
      </ScrollArea>
    </div>
  );
}
