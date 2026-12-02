import { useCallback, useEffect, useState } from "react";

import type { WorkspacePort } from "@/Application/Ports/Interfaces/WorkspacePort";

import type { WorkspaceTextFileEditor } from "./Interfaces/WorkspaceTextFileEditor";

/** A missing file reads as empty; `save` makes a missing folder first. */
export function useWorkspaceTextFile(port: WorkspacePort, path: string | null, onSaved?: () => void): WorkspaceTextFileEditor
{
  const [saved, setSaved] = useState<string | null>(null);
  const [text, setText] = useState("");
  const [exists, setExists] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;

    setSaved(null);
    setError(null);

    if (path === null) {
      return;
    }

    void port.pathInfo(path).then(async (info) => {
      const content = info.exists ? (await port.readWorkspaceText(path)).content : "";

      if (!cancelled) {
        setExists(info.exists);
        setSaved(content);
        setText(content);
      }
    }).catch((failure: unknown) => !cancelled && setError(failure instanceof Error ? failure.message : String(failure)));

    return () => {
      cancelled = true;
    };
  }, [path, port]);

  const save = useCallback(async (next?: string): Promise<boolean> => {
    if (path === null) {
      return false;
    }

    const content = next ?? text;
    setSaving(true);

    try {
      const folder = path.replace(/[\\/][^\\/]*$/u, "");

      if (folder.length > 0 && folder !== path && !(await port.pathInfo(folder)).exists) {
        await port.makeFolder(folder);
      }

      await port.writeWorkspaceBytes(path, new TextEncoder().encode(content));
      setSaved(content);
      setText(content);
      setExists(true);
      setError(null);
      onSaved?.();

      return true;
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : String(failure));

      return false;
    } finally {
      setSaving(false);
    }
  }, [onSaved, path, port, text]);

  return {
    text,
    setText,
    loaded: saved !== null,
    exists,
    dirty: saved !== null && text !== saved,
    saving,
    error,
    save,
    revert: () => setText(saved ?? ""),
  };
}
