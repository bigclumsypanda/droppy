import { invoke } from "@tauri-apps/api/core";
import { emitTo, listen } from "@tauri-apps/api/event";
import { getCurrentWebviewWindow } from "@tauri-apps/api/webviewWindow";

import type { DroppyDrag } from "@/Application/Ports/Interfaces/DroppyDrag";
import type { DroppyFrame } from "@/Application/Ports/Interfaces/DroppyFrame";
import type { DroppySettings } from "@/Application/Ports/Interfaces/DroppySettings";
import type { DroppyRequest, OverlayPort } from "@/Application/Ports/Interfaces/OverlayPort";
import type { PlacedMark } from "@/Application/Ports/Interfaces/PlacedMark";

export class OverlayAdapter
{
  static create(): OverlayPort
  {
    return {
      setFloatingDroppy: (enabled) => invoke("overlay.set_floating", { request: { enabled } }),
      onDroppyRequest: (listener) => listen<string>("overlay:request", (event) => OverlayAdapter.isRequest(event.payload) && listener(event.payload)),
      onDroppyShown: (listener) => listen<boolean>("overlay:droppy-shown", (event) => listener(event.payload === true)),
      feedDroppy: (frame) => void emitTo("droppy", "droppy:frame", frame).catch(() => undefined),
      onDroppyFrame: (listener) => listen<DroppyFrame>("droppy:frame", (event) => listener(event.payload)),
      onDroppyPointer: (listener) => listen<[number, number]>("droppy:pointer", (event) => listener({ x: event.payload[0], y: event.payload[1] })),
      onHighlight: (listener) => listen<{ x: number; y: number; width: number; height: number }>("overlay:highlight", (event) => listener(event.payload)),
      onMarks: (listener) => listen<readonly PlacedMark[]>("overlay:marks", (event) => listener(event.payload)),
      // Told to each window on its own (Droppy's ends with the turn, the glow's once the marks are gone).
      onDesktopControl: (listener) => getCurrentWebviewWindow().listen<boolean>("overlay:controlling", (event) => listener(event.payload === true)),
      askMainWindow: async (request) => {
        if (request === "open") {
          await invoke("overlay.open_main", {});

          return;
        }

        if (request === "hide") {
          await invoke("overlay.hide_droppy", {});
        }

        await emitTo("main", "overlay:request", request);
      },
      // Droppy's own drag, not the system's: Windows would stop the window's top at the screen's.
      dragDroppy: () => invoke("overlay.drag_droppy", {}),
      holdDroppy: (hold, on) => invoke("overlay.hold", { request: { hold, on } }),
      tellCompanionSpot: (spot) => invoke("overlay.companion_spot", { request: { spot } }),
      setDroppyShapes: (shapes) => invoke("overlay.droppy_hit", { request: { shapes } }),
      showDroppyMenu: () => invoke("overlay.droppy_menu", {}),
      configureDroppy: (settings) => invoke("overlay.configure_droppy", { request: settings }),
      droppySettings: () => invoke("overlay.droppy_settings", {}),
      onDroppySettings: (listener) => listen<DroppySettings>("overlay:droppy-settings", (event) => listener(event.payload)),
      onDroppyLanding: (listener) => listen("droppy:landing", () => listener()),
      onDroppyMotion: (listener) => listen<[number, number]>("droppy:motion", (event) => listener({ x: event.payload[0], y: event.payload[1] })),
      onDroppyCarry: (listener) => listen<[number, number] | null>("droppy:carry", (event) => listener(event.payload === null ? null : { x: event.payload[0], y: event.payload[1] })),
      onDroppyDrag: async (listener) => {
        const taken = await listen("droppy:drag-start", () => listener(null));
        const dropped = await listen<DroppyDrag>("droppy:dragged", (event) => listener(event.payload));

        return () => {
          taken();
          dropped();
        };
      },
    };
  }

  private static isRequest(value: unknown): value is DroppyRequest
  {
    return value === "press" || value === "poke" || value === "stop" || value === "takeover" || value === "open" || value === "hide" || value === "observer" || value === "record"
      || value === "screenshot";
  }
}
