import { getCurrentWebview } from "@tauri-apps/api/webview";

import type { NativeBridge } from "@/Application/Ports/Interfaces/NativeBridge";
import type { FileDropListener } from "@/Application/Ports/Types/FileDropListener";

/** The native side remembers the dropped paths, the only ones `project_db.stage_dropped` reads. */
export class FileDropAdapter
{
  static create(): Required<Pick<NativeBridge, "listenForFileDrops">>
  {
    return {
      async listenForFileDrops(listener: FileDropListener): Promise<() => void>
      {
        return getCurrentWebview().onDragDropEvent((event) => {
          const payload = event.payload;

          if (payload.type === "drop") {
            // Tauri reports physical pixels; the webview hit-tests in CSS pixels.
            const scale = window.devicePixelRatio || 1;

            listener({ type: "drop", paths: payload.paths, position: { x: payload.position.x / scale, y: payload.position.y / scale } });

            return;
          }

          listener({ type: payload.type, paths: "paths" in payload ? payload.paths : [] });
        });
      },
    };
  }
}
