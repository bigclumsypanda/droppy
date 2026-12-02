import { useCallback, useEffect, useMemo, useRef } from "react";
import { useTranslation } from "react-i18next";

import type { ProjectFileToolDependencies } from "@/Application/Agents/Interfaces/ProjectFileToolDependencies";
import type { ComposerDraftPart } from "@/Application/Chat/Mentions/Types/ComposerDraftPart";
import type { NativeBridge } from "@/Application/Ports/Interfaces/NativeBridge";
import type { WorkspaceFileSink } from "@/Application/Projects/Files/Interfaces/WorkspaceFileSink";
import { BrowserPictureTranscoder } from "@/Application/Projects/Files/Models/BrowserPictureTranscoder";
import { ProjectImageDownloader } from "@/Application/Projects/Files/Models/ProjectImageDownloader";
import { WorkspaceFileReader } from "@/Application/Projects/Files/Models/WorkspaceFileReader";
import { WorkspaceFileSendSink } from "@/Application/Projects/Files/Models/WorkspaceFileSendSink";
import { WorkspaceFileService } from "@/Application/Projects/Files/Models/WorkspaceFileService";
import type { OpenProjectFileService } from "@/Application/Projects/ProjectFiles/Interfaces/OpenProjectFileService";
import type { WorkspaceFile } from "@/Domain/Project/Interfaces/WorkspaceFile";
import { BrowserPictureMagnifier } from "@/Views/Lib/Raster/BrowserPictureMagnifier";
import { BrowserPictureScaler } from "@/Views/Lib/Raster/BrowserPictureScaler";
import { BrowserWorkspaceFileMedia } from "@/Views/Models/Files/BrowserWorkspaceFileMedia";
import { WorkspaceFileMentions } from "@/Views/Models/Files/WorkspaceFileMentions";
import { WorkspaceFilePictureLoader } from "@/Views/Models/Files/WorkspaceFilePictureLoader";
import { WorkspaceFileThumbnailCache } from "@/Views/Models/Files/WorkspaceFileThumbnailCache";
import { useNotifications } from "@/Views/Providers/Notifications/notifications-context";

import type { WorkspaceFilesController } from "./Interfaces/WorkspaceFilesController";
import { useFilesPagePreference } from "./useFilesPagePreference";

/** A mention queue lets "Mention in chat" reach the composer even before it mounts. */
export function useWorkspaceFiles(projectFiles: OpenProjectFileService, projectId: string | null, bridge: NativeBridge): WorkspaceFilesController
{
  const { t } = useTranslation("editor");
  const { notify } = useNotifications();
  const media = useMemo(() => new BrowserWorkspaceFileMedia(), []);
  const magnifier = useMemo(() => new BrowserPictureMagnifier(), []);

  // Bytes are kept by hash, so a file reads the same from whatever project names it.
  const readBytes = useCallback((file: WorkspaceFile): Promise<Uint8Array> => bridge.readStoredFile(file.sha256), [bridge]);
  const stageBytes = useCallback((name: string, bytes: Uint8Array) => bridge.stageFileBytes(name, bytes), [bridge]);

  const reader = useMemo(() => new WorkspaceFileReader(readBytes, { vectors: media, magnifier }), [readBytes, magnifier, media]);
  const thumbnailsRef = useRef<WorkspaceFileThumbnailCache | null>(null);
  // Switching projects rebuilds the services bound to the accessor.
  const accessor = useMemo(() => projectId === null ? null : projectFiles.accessor(), [projectFiles, projectId]);

  const service = useMemo(() => {
    if (accessor === null) {
      return null;
    }

    return new WorkspaceFileService(accessor, bridge, (sha256s) => thumbnailsRef.current?.restored(sha256s));
  }, [accessor, bridge]);

  const transcoder = useMemo(() => new BrowserPictureTranscoder(), []);
  const filesPage = useFilesPagePreference();
  const keepsAttachments = filesPage.current;

  const downloader = useMemo(() => service === null ? null : new ProjectImageDownloader({ download: (url, signal) => bridge.downloadPicture(url, signal), service, transcoder }), [
    bridge,
    service,
    transcoder,
  ]);

  const serviceRef = useRef(service);
  serviceRef.current = service;
  const insert = useRef<((parts: readonly ComposerDraftPart[]) => void) | null>(null);
  const pending = useRef<readonly ComposerDraftPart[] | null>(null);

  const read = useCallback((file: WorkspaceFile, part: number) => reader.read(file, part), [reader]);

  const thumbnails = useMemo(() => {
    if (accessor === null) {
      return null;
    }

    const cache: WorkspaceFileThumbnailCache = new WorkspaceFileThumbnailCache((file) =>
      WorkspaceFilePictureLoader.load(file, {
        read: (wanted, part) => reader.read(wanted, part),
        readBytes,
        objectUrl: (blob) => cache.track(URL.createObjectURL(blob)),
        fit: (blob, maxSide) => BrowserPictureScaler.fit(blob, maxSide),
      })
    );

    return cache;
  }, [accessor, readBytes, reader]);

  thumbnailsRef.current = thumbnails;

  useEffect(() => () => thumbnails?.dispose(), [thumbnails]);

  const addDropped = useMemo(() => {
    if (service === null) {
      return null;
    }

    return async (paths: readonly string[]): Promise<void> => {
      const result = await service.addDropped(paths);

      if (result.rejected.length > 0) {
        notify(t("files.rejected", { reasons: result.rejected.join("; ") }), { tone: "error" });
      }
    };
  }, [notify, service, t]);

  // With chat attachments kept out, a sent file stays with the chat (its attachment tools reach it).
  const sink = useCallback((): WorkspaceFileSink | null => {
    const live = serviceRef.current;

    if (live === null || !keepsAttachments.current.chatAttachmentsInFiles) {
      return null;
    }

    return new WorkspaceFileSendSink(live, (reasons) => notify(t("files.notSent", { reasons: reasons.join("; ") }), { tone: "error" }));
  }, [keepsAttachments, notify, t]);

  const toolDependencies = useCallback((): ProjectFileToolDependencies | null => {
    if (accessor === null || downloader === null) {
      return null;
    }

    return {
      files: () => accessor.get().files,
      reader,
      magnifier,
      readBytes,
      placeable: media,
      saveImageFromUrl: (url, name, call) => downloader.save(url, name, call),
      stageBytes,
      fetchPicture: (url, name, call) => downloader.fetch(url, name, call),
    };
  }, [accessor, readBytes, downloader, magnifier, media, reader, stageBytes]);

  const registerComposerDraft = useCallback((next: ((parts: readonly ComposerDraftPart[]) => void) | null): void => {
    insert.current = next;
    const waiting = pending.current;

    if (next !== null && waiting !== null) {
      pending.current = null;
      next(waiting);
    }
  }, []);

  const draft = useCallback((parts: readonly ComposerDraftPart[]): void => {
    if (insert.current === null) {
      pending.current = parts;

      return;
    }

    insert.current(parts);
  }, []);

  const mention = useCallback((file: WorkspaceFile): void => draft([WorkspaceFileMentions.item(file)]), [draft]);

  const pagePreference = filesPage.value;
  const changePagePreference = filesPage.change;

  return useMemo(() => ({
    service,
    transcoder,
    read,
    thumbnails,
    addDropped,
    sink,
    toolDependencies,
    registerComposerDraft,
    mention,
    draft,
    pagePreference,
    changePagePreference,
  }), [
    addDropped,
    changePagePreference,
    draft,
    mention,
    pagePreference,
    read,
    registerComposerDraft,
    service,
    sink,
    thumbnails,
    toolDependencies,
    transcoder,
  ]);
}
