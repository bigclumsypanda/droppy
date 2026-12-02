import type { DesktopPort } from "@/Application/Ports/Interfaces/DesktopPort";

import type { MockNativeBridge } from "../Models/MockNativeBridge";

const UNAVAILABLE = "the desktop can be driven only in the desktop app";

export const desktopMockMethods: ThisType<MockNativeBridge> & DesktopPort = {
  desktopLook: () => Promise.reject(new Error(UNAVAILABLE)),
  desktopFocus: () => Promise.reject(new Error(UNAVAILABLE)),
  desktopAct: () => Promise.reject(new Error(UNAVAILABLE)),
  desktopKeys: () => Promise.reject(new Error(UNAVAILABLE)),
  desktopPointer: () => Promise.reject(new Error(UNAVAILABLE)),
  desktopMark: () => Promise.reject(new Error(UNAVAILABLE)),
  desktopShot: () => Promise.reject(new Error(UNAVAILABLE)),
  desktopGlance: () => Promise.reject(new Error(UNAVAILABLE)),
  desktopRecordStart: () => Promise.resolve(),
  desktopRecordTake: () => Promise.resolve(null),
  desktopRecordStop: () => Promise.resolve(),
  desktopAfter: () => Promise.reject(new Error(UNAVAILABLE)),
  desktopFrames: () => Promise.reject(new Error(UNAVAILABLE)),
  desktopWindows: () => Promise.reject(new Error(UNAVAILABLE)),
  desktopWindow: () => Promise.reject(new Error(UNAVAILABLE)),
  desktopOpenApp: () => Promise.reject(new Error(UNAVAILABLE)),
  desktopClipboardRead: () => Promise.reject(new Error(UNAVAILABLE)),
  desktopClipboardWrite: () => Promise.reject(new Error(UNAVAILABLE)),
  desktopBeginControl: () => Promise.resolve(),
  desktopEndControl: () => Promise.resolve(),
};
