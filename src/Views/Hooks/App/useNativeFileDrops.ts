import { useEffect, useRef } from "react";

import type { NativeBridge } from "@/Application/Ports/Interfaces/NativeBridge";
import { FileDropNaming } from "@/Application/Projects/Files/Drop/FileDropNaming";
import type { FileDropInput } from "@/Application/Projects/Files/Drop/Interfaces/FileDropInput";
import type { Point } from "@/Shared/Geometry/Point";

/** The webview's own drop events never see native file drops on Windows. */
export function useNativeFileDrops(bridge: NativeBridge, handleDrop: (inputs: readonly FileDropInput[], position?: Point) => Promise<void>): void
{
  const handleDropRef = useRef(handleDrop);

  handleDropRef.current = handleDrop;

  useEffect(() => {
    if (bridge.listenForFileDrops === undefined) {
      return;
    }

    let disposed = false;
    let unsubscribe: (() => void) | null = null;

    void bridge
      .listenForFileDrops((event) => {
        if (disposed || event.type !== "drop") {
          return;
        }

        void handleDropRef.current(event.paths.map((path) => ({ path, name: FileDropNaming.baseNameOf(path) })), event.position);
      })
      .then((cleanup) => {
        if (disposed) {
          cleanup();
        } else {
          unsubscribe = cleanup;
        }
      });

    return () => {
      disposed = true;
      unsubscribe?.();
    };
  }, [bridge]);
}
