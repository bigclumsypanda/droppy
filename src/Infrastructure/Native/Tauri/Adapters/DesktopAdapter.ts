import { invoke } from "@tauri-apps/api/core";

import { NativeErrorMapper } from "@/Application/Errors/NativeErrorMapper";
import type { DesktopPort } from "@/Application/Ports/Interfaces/DesktopPort";

export class DesktopAdapter
{
  static create(): DesktopPort
  {
    return {
      desktopLook: (request) => DesktopAdapter.call("desktop.look", { request }),
      desktopFocus: (window) => DesktopAdapter.call("desktop.focus", { request: { window } }),
      desktopAct: (request) => DesktopAdapter.call("desktop.act", { request }),
      desktopKeys: (request) => DesktopAdapter.call("desktop.keys", { request }),
      desktopPointer: (request) => DesktopAdapter.call("desktop.pointer", { request }),
      desktopMark: (request) => DesktopAdapter.call("desktop.mark", { request }),
      desktopShot: (request) => DesktopAdapter.call("desktop.shot", { request }),
      desktopGlance: (request) => DesktopAdapter.call("desktop.glance", { request }),
      desktopRecordStart: (request) => DesktopAdapter.call("desktop.record_start", { request }),
      desktopRecordTake: (request) => DesktopAdapter.call("desktop.record_take", { request }),
      desktopRecordStop: () => DesktopAdapter.call("desktop.record_stop", {}),
      desktopAfter: (request) => DesktopAdapter.call("desktop.after", { request }),
      desktopFrames: (request) => DesktopAdapter.call("desktop.frames", { request }),
      desktopWindows: () => DesktopAdapter.call("desktop.windows", {}),
      desktopWindow: (request) => DesktopAdapter.call("desktop.window", { request }),
      desktopOpenApp: (request) => DesktopAdapter.call("desktop.open_app", { request }),
      desktopClipboardRead: () => DesktopAdapter.call("desktop.clipboard_read", {}),
      desktopClipboardWrite: (request) => DesktopAdapter.call("desktop.clipboard_write", { request }),
      desktopBeginControl: (hands) => DesktopAdapter.call("overlay.begin_control", { hands }),
      desktopEndControl: () => DesktopAdapter.call("overlay.end_control", {}),
    };
  }

  private static async call<T>(command: string, args: Record<string, unknown>): Promise<T>
  {
    try {
      return await invoke<T>(command, args);
    } catch (error) {
      throw NativeErrorMapper.fromPayload(error);
    }
  }
}
