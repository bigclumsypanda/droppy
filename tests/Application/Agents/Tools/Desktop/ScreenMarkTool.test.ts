import { describe, expect, it } from "vitest";

import { ScreenMarkTool } from "@/Application/Agents/Tools/Desktop/ScreenMarkTool";
import type { DesktopPort } from "@/Application/Ports/Interfaces/DesktopPort";

describe("ScreenMarkTool", () => {
  it("draws the marks the model wrote with only the fields the native side takes", async () => {
    const asked: unknown[] = [];

    const port: Pick<DesktopPort, "desktopMark" | "desktopBeginControl"> = {
      desktopBeginControl: () => Promise.resolve(),
      desktopMark: (request) => {
        asked.push(request);

        return Promise.resolve("drew 3 mark(s) on the user's screen");
      },
    };

    const tool = ScreenMarkTool.create(port as DesktopPort);

    const done = await tool.handle({
      marks: [
        { shape: "box", n: 12, color: "yellow", fill: true },
        { shape: "arrow", x: 40, y: 60, toX: 300, toY: 220, zoomed: true, extra: "ignored" },
        { shape: "label", x: 310, y: 210, text: "Save here", color: "purple" },
      ],
    }, { isCurrent: () => true } as never);

    expect(asked).toEqual([{
      marks: [
        { shape: "box", n: 12, color: "yellow", fill: true },
        { shape: "arrow", x: 40, y: 60, toX: 300, toY: 220, zoomed: true },
        { shape: "label", x: 310, y: 210, text: "Save here" },
      ],
    }]);

    expect(done).toMatchObject({ ok: true, summary: "drew 3 mark(s) on the user's screen." });
  });
});
