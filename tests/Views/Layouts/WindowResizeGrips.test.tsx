// @vitest-environment jsdom
import { render } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import type { NativeBridge } from "@/Application/Ports/Interfaces/NativeBridge";
import { MockNativeBridge } from "@/Infrastructure/Native/Mock/Models/MockNativeBridge";
import { WindowResizeGrips } from "@/Views/Layouts/WindowResizeGrips";

function gripsBridge(maximized = false): NativeBridge
{
  const bridge = new MockNativeBridge();

  bridge.windowState = { ...bridge.windowState, maximized };

  vi.spyOn(bridge, "watchWindowMaximized").mockImplementation((listener) => {
    listener(bridge.windowState.maximized);

    return Promise.resolve(() => undefined);
  });

  return bridge;
}

describe("WindowResizeGrips", () => {
  it("stays hidden for maximized windows and macOS chrome", () => {
    const maximized = render(<WindowResizeGrips bridge={gripsBridge(true)} platform="linux" />);
    expect(maximized.queryByTestId("window-resize-grips")).toBeNull();
    maximized.unmount();

    const mac = render(<WindowResizeGrips bridge={gripsBridge()} platform="macos" />);
    expect(mac.queryByTestId("window-resize-grips")).toBeNull();
    mac.unmount();
  });
});
