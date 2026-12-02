import { describe, expect, it } from "vitest";

import { DesktopLookDiff } from "@/Application/Agents/Tools/Desktop/DesktopLookDiff";
import { DesktopToolSet } from "@/Application/Agents/Tools/Desktop/DesktopToolSet";
import type { DesktopLook } from "@/Application/Ports/Interfaces/DesktopLook";
import type { DesktopPort } from "@/Application/Ports/Interfaces/DesktopPort";

const WINDOW = { handle: 7, title: "Untitled - Notepad", app: "notepad.exe", minimized: false, bounds: { x: 0, y: 0, width: 800, height: 600 } };

function look(text: string): DesktopLook
{
  return { look: { window: WINDOW, text, numbered: 3, more: 0 }, windows: [WINDOW, { ...WINDOW, handle: 9, title: "Blender", app: "blender.exe" }] };
}

describe("DesktopLookDiff", () => {
  const before = 'Window "Notes" (notepad.exe)\n#1 menu item "File"\n#2 menu item "Edit"\n#3 field "Text" = "hi"';

  it("tells only the lines that are new and how many went away", () => {
    const after = 'Window "Notes" (notepad.exe)\n#1 menu item "File"\n#2 menu item "Edit"\n#3 field "Text" = "hi there"\n#4 menu item "Save"';

    expect(DesktopLookDiff.describe(before, after)).toBe(
      'Changed in Window "Notes" (notepad.exe) (new things got new numbers):\n#3 field "Text" = "hi there"\n#4 menu item "Save"\n(1 lines went away)',
    );

    expect(DesktopLookDiff.describe(before, before)).toBe("Nothing in the window changed (numbers as before).");

    const renumbered = 'Window "Notes" (notepad.exe)\n#1 menu item "File"\n#2 menu item "Edit"\n#7 field "Text" = "hi"';

    expect(DesktopLookDiff.describe(before, renumbered)).toBe('Nothing new in the window, but some numbers moved.\nRenumbered (use these numbers now):\n#7 field "Text" = "hi"');
  });

  it("shows another window whole", () => {
    expect(DesktopLookDiff.describe(before, 'Window "Save as" (notepad.exe)\n#9 button "Save"')).toBe('The window changed:\nWindow "Save as" (notepad.exe)\n#9 button "Save"');
  });
});

const SHOT = { data: "c2hvdA==", width: 800, height: 600 };

describe("DesktopToolSet", () => {
  it("reads a window with the others listed, acts by number and answers with what changed and a picture after it", async () => {
    const calls: string[] = [];

    const port: Pick<DesktopPort, "desktopLook" | "desktopAct" | "desktopAfter" | "desktopBeginControl"> = {
      desktopBeginControl: () => {
        calls.push("begin");

        return Promise.resolve();
      },
      desktopLook: (request) => {
        calls.push(`look ${JSON.stringify(request)}`);

        return Promise.resolve(look('Window "Untitled - Notepad" (notepad.exe)\n#1 menu item "File"'));
      },
      desktopAct: (request) => {
        calls.push(`act ${request.number} ${request.action}`);

        return Promise.resolve("click at its place");
      },
      desktopAfter: (request) => {
        calls.push(`after ${JSON.stringify(request)}`);

        return Promise.resolve({ ...look('Window "Untitled - Notepad" (notepad.exe)\n#1 menu item "File"\n#2 menu item "Save"'), shot: SHOT });
      },
    };

    const tools = new DesktopToolSet(port as DesktopPort).create();
    const run = (name: string, input: Record<string, unknown>) => tools.find((tool) => tool.name === name)!.handle(input, { isCurrent: () => true } as never);

    const first = await run("screen_look", { window: "notepad" });

    expect(first).toMatchObject({ ok: true, summary: 'Window "Untitled - Notepad" (notepad.exe)\n#1 menu item "File"\nOther windows: "Blender" (blender.exe)' });

    const acted = await run("screen_act", { n: 1 });

    expect(acted).toMatchObject({ ok: true, data: { image: { mediaType: "image/jpeg", dataBase64: SHOT.data } } });
    expect((acted as { summary: string }).summary).toContain('#2 menu item "Save"');
    expect((acted as { summary: string }).summary).toContain("The window after it, a ring where the pointer acted");
    expect((acted as { summary: string }).summary).toContain("Picture 800×600.");
    expect(calls).toEqual(["begin", 'look {"window":"notepad"}', "begin", "act 1 click", 'after {"window":"7"}']);
  });

  it("pastes text when asked, and tells when the window of the last look is gone; a minimized one has no picture", async () => {
    const keys: unknown[] = [];
    const blender = { ...WINDOW, handle: 9, title: "Blender", app: "blender.exe" };

    const port: Pick<DesktopPort, "desktopLook" | "desktopKeys" | "desktopAfter" | "desktopBeginControl"> = {
      desktopBeginControl: () => Promise.resolve(),
      desktopLook: () => Promise.resolve(look('Window "Untitled - Notepad" (notepad.exe)')),
      desktopAfter: () => Promise.resolve({ look: { window: blender, text: 'Window "Blender" (blender.exe)', numbered: 0, more: 0 }, windows: [blender], shot: null }),
      desktopKeys: (request) => {
        keys.push(request);

        return Promise.resolve('pasted 3 characters (into "Blender", blender.exe)');
      },
    };

    const tools = new DesktopToolSet(port as DesktopPort).create();
    const run = (name: string, input: Record<string, unknown>) => tools.find((tool) => tool.name === name)!.handle(input, { isCurrent: () => true } as never);

    await run("screen_look", {});
    const typed = await run("screen_keys", { text: "1+1", via: "paste" });

    expect(keys).toEqual([{ text: "1+1", via: "paste" }]);
    expect(typed).toMatchObject({ ok: true });
    expect(typed).not.toHaveProperty("data");
    expect((typed as { summary: string }).summary).toContain('The window of the last look is gone or a new one opened over it; this is "Blender", in front now.');
  });

  it("takes a clean picture when asked, and a part of the last one up close", async () => {
    const asked: unknown[] = [];

    const port: Pick<DesktopPort, "desktopShot" | "desktopBeginControl"> = {
      desktopBeginControl: () => Promise.resolve(),
      desktopShot: (request) => {
        asked.push(request);

        const frame = { screenWidth: 1000, screenHeight: 750, perPixel: 1.25, scalePercent: 125, pointer: [410, 300] as const, numbered: false, moving: false, closeUp: false };

        return Promise.resolve(request.region === undefined ? { ...SHOT, frame } : { data: "Y2xvc2U=", width: 640, height: 1280 });
      },
    };

    const [shot] = new DesktopToolSet(port as DesktopPort).create().filter((tool) => tool.name === "screen_shot");
    const context = { isCurrent: () => true } as never;

    const whole = await shot!.handle({ window: "Balatro", numbers: false }, context);
    const close = await shot!.handle({ zoom: [400, 480, 540, 660] }, context);

    expect(asked).toEqual([{ window: "Balatro", numbered: false }, { region: [400, 480, 540, 660] }]);

    expect(whole).toMatchObject({
      summary: "Picture 800×600 (clean, no numbers) of a window 1000×750 on the screen: 1 pixel here is 1.25 of the screen's, window scale 125 %. The pointer is at 410, 300 of this picture.",
    });

    expect(close).toMatchObject({
      ok: true,
      summary:
        "Up close: 400, 480, 540, 660 of the last picture, enlarged to 640×1280. Aim at it in its own pixels with screen_point zoomed: true (x here is 400 + x × 0.219 of the last picture, y is 480 + y × 0.219). The pointer is off this picture.",
    });
  });

  it("aims in a close-up's pixels when asked, and says when the window looked at is covered", async () => {
    const pointed: unknown[] = [];

    const port: Pick<DesktopPort, "desktopPointer" | "desktopAfter" | "desktopLook" | "desktopBeginControl"> = {
      desktopBeginControl: () => Promise.resolve(),
      desktopPointer: (request) => {
        pointed.push(request);

        return Promise.resolve("hover at 120, 80 of the close-up");
      },
      desktopAfter: () =>
        Promise.resolve({
          ...look('Window "Untitled - Notepad" (notepad.exe)'),
          shot: { ...SHOT, frame: { screenWidth: 200, screenHeight: 150, perPixel: 0.25, pointer: [120, 80] as const, numbered: false, moving: true, closeUp: true } },
        }),
      desktopLook: () => Promise.resolve({ look: { window: WINDOW, text: 'Window "Untitled - Notepad" (notepad.exe)', numbered: 0, more: 0 }, windows: [{ ...WINDOW, handle: 9 }, WINDOW] }),
    };

    const tools = new DesktopToolSet(port as DesktopPort).create();
    const context = { isCurrent: () => true } as never;

    const hovered = await tools.find((tool) => tool.name === "screen_point")!.handle({ x: 120, y: 80, do: "hover", zoomed: true }, context);
    const looked = await tools.find((tool) => tool.name === "screen_look")!.handle({}, context);

    expect(pointed).toEqual([{ x: 120, y: 80, action: "hover", zoomed: true }]);

    expect((hovered as { summary: string }).summary).toContain(
      "Your close-up again after it (800×600, the same region): aim in it with zoomed: true. The pointer is at 120, 80 of this picture. It was still moving when pictured",
    );

    expect((looked as { summary: string }).summary).toContain("Not in front: another window is over it.");
  });

  it("puts frames of motion on one picture, with when each was taken", async () => {
    const asked: unknown[] = [];

    const port: Pick<DesktopPort, "desktopFrames" | "desktopBeginControl"> = {
      desktopBeginControl: () => Promise.resolve(),
      desktopFrames: (request) => {
        asked.push(request);

        return Promise.resolve({ data: "ZnJhbWVz", width: 1600, height: 600, columns: 3, rows: 2, times: [0, 200, 400, 600, 800, 1000], skipped: 0 });
      },
    };

    const [frames] = new DesktopToolSet(port as DesktopPort).create().filter((tool) => tool.name === "screen_frames");
    const seen = await frames!.handle({ window: "game", every: 200 }, { isCurrent: () => true } as never);

    expect(asked).toEqual([{ window: "game", everyMs: 200 }]);
    expect(seen).toMatchObject({ ok: true, summary: "Frames 1–6, 3 across, taken at 0, 200, 400, 600, 800, 1000 ms (picture 1600×600).", data: { image: { dataBase64: "ZnJhbWVz" } } });
  });
});
