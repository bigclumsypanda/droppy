import { useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";

import type { WorkspaceLayoutPreference } from "@/Application/Preferences/Interfaces/WorkspaceLayoutPreference";
import { INSPECTOR_LIST_HEIGHT } from "@/Views/Models/Voice/Config/InspectorConfig";
import type { InspectorLayout } from "@/Views/Models/Voice/Interfaces/InspectorLayout";
import { PreferencesContext } from "@/Views/Providers/Preferences/preferences-context";

export function useInspectorLayout(): InspectorLayout
{
  const preferences = useContext(PreferencesContext);
  const [folded, setFolded] = useState<ReadonlySet<string>>(new Set());
  const [heights, setHeights] = useState<Readonly<Record<string, number>>>({});
  const touched = useRef(false);

  useEffect(() => {
    if (preferences === null) {
      return;
    }

    void preferences.getWorkspaceLayout().then((stored) => {
      if (touched.current) {
        return;
      }

      setFolded(new Set(stored.inspectorFolded ?? []));
      setHeights(stored.inspectorHeights ?? {});
    });
  }, [preferences]);

  const keep = useCallback((patch: (stored: WorkspaceLayoutPreference) => WorkspaceLayoutPreference): void => {
    if (preferences === null) {
      return;
    }

    void preferences.getWorkspaceLayout()
      .then((stored) => preferences.setWorkspaceLayout(patch(stored)))
      .catch((error: unknown) => console.warn("[droppy] failed to keep the side panel's layout", error));
  }, [preferences]);

  const fold = useCallback((id: string, next: boolean): void => {
    touched.current = true;

    setFolded((current) => {
      const updated = new Set(current);

      if (next) {
        updated.add(id);
      } else {
        updated.delete(id);
      }

      return updated;
    });

    keep((stored) => {
      const kept = new Set(stored.inspectorFolded ?? []);

      if (next) {
        kept.add(id);
      } else {
        kept.delete(id);
      }

      return { ...stored, inspectorFolded: [...kept] };
    });
  }, [keep]);

  const previewHeight = useCallback((id: string, height: number): void => {
    touched.current = true;
    setHeights((current) => ({ ...current, [id]: bounded(height) }));
  }, []);

  const commitHeight = useCallback((id: string, height: number): void => {
    const kept = bounded(height);

    touched.current = true;
    setHeights((current) => ({ ...current, [id]: kept }));
    keep((stored) => ({ ...stored, inspectorHeights: { ...stored.inspectorHeights, [id]: kept } }));
  }, [keep]);

  return useMemo(() => ({
    folded: (id: string) => folded.has(id),
    fold,
    height: (id: string) => heights[id] ?? INSPECTOR_LIST_HEIGHT.fallback,
    previewHeight,
    commitHeight,
  }), [folded, heights, fold, previewHeight, commitHeight]);
}

function bounded(height: number): number
{
  return Math.round(Math.min(INSPECTOR_LIST_HEIGHT.max, Math.max(INSPECTOR_LIST_HEIGHT.min, height)));
}
