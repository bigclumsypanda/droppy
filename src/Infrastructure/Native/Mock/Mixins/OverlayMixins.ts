import type { OverlayPort } from "@/Application/Ports/Interfaces/OverlayPort";

import type { MockNativeBridge } from "../Models/MockNativeBridge";

const NOTHING = (): void => undefined;

export const overlayMockMethods: ThisType<MockNativeBridge> & OverlayPort = {
  setFloatingDroppy: () => Promise.resolve(),
  onDroppyRequest: () => Promise.resolve(NOTHING),
  onDroppyShown: () => Promise.resolve(NOTHING),
  feedDroppy: NOTHING,
  onDroppyFrame: () => Promise.resolve(NOTHING),
  onDesktopControl: () => Promise.resolve(NOTHING),
  onHighlight: () => Promise.resolve(NOTHING),
  onMarks: () => Promise.resolve(NOTHING),
  onDroppyPointer: () => Promise.resolve(NOTHING),
  askMainWindow: () => Promise.resolve(),
  dragDroppy: () => Promise.resolve(),
  holdDroppy: () => Promise.resolve(),
  tellCompanionSpot: () => Promise.resolve(),
  setDroppyShapes: () => Promise.resolve(),
  showDroppyMenu: () => Promise.resolve(),
  configureDroppy: () => Promise.resolve(),
  droppySettings: () => Promise.resolve({ pinned: false, size: 100, recorded: true }),
  onDroppySettings: () => Promise.resolve(NOTHING),
  onDroppyLanding: () => Promise.resolve(NOTHING),
  onDroppyMotion: () => Promise.resolve(NOTHING),
  onDroppyCarry: () => Promise.resolve(NOTHING),
  onDroppyDrag: () => Promise.resolve(NOTHING),
};
