import { describe, expect, it } from "vitest";

import { ClipboardTool } from "@/Application/Agents/Tools/Desktop/ClipboardTool";
import { DesktopSteps } from "@/Application/Agents/Tools/Desktop/DesktopSteps";
import { DesktopToolSet } from "@/Application/Agents/Tools/Desktop/DesktopToolSet";
import { DesktopWait } from "@/Application/Agents/Tools/Desktop/DesktopWait";
import type { DesktopLook } from "@/Application/Ports/Interfaces/DesktopLook";
import type { DesktopPort } from "@/Application/Ports/Interfaces/DesktopPort";
import type { DesktopWindow } from "@/Application/Ports/Interfaces/DesktopWindow";

const EDITOR: DesktopWindow = { handle: 41, title: "Report - Writer", app: "writer.exe", minimized: false, bounds: { x: 0, y: 0, width: 900, height: 700 } };
const DIALOG: DesktopWindow = { handle: 42, title: "Export done", app: "writer.exe", minimized: false, bounds: { x: 300, y: 200, width: 300, height: 160 } };
const SHOT = { data: "bmV3dG9vbHM=", width: 900, height: 700 };

function looked(window: DesktopWindow, text: string, matched: number): DesktopLook
{
  return { look: { window, text, numbered: 4, matched, more: 0 }, windows: [window] };
}

function tools(port: Partial<DesktopPort>)
{
  const all = new DesktopToolSet({ desktopBeginControl: () => Promise.resolve(), ...port } as DesktopPort).create();

  return (name: string, input: Record<string, unknown>, signal?: AbortSignal) =>
    all.find((tool) => tool.name === name)!.handle(input, { isCurrent: () => true, isDisabled: () => false, ...(signal === undefined ? {} : { signal }) } as never);
}

describe("DesktopWait", () => {
  it("looks again until the words show in the window, then says after how long", async () => {
    let looks = 0;

    const port = {
      desktopLook: (request: { readonly window?: string; readonly find?: string }) => {
        looks += 1;
        expect(request).toEqual({ window: "41", find: "Saved" });

        return Promise.resolve(looked(EDITOR, "", looks >= 2 ? 1 : 0));
      },
    } as unknown as DesktopPort;

    const waited = await DesktopWait.until(port, { text: "Saved", seconds: 5 }, "41");

    expect(waited).toMatchObject({ met: true, window: 41 });
    expect(waited.said).toMatch(/^"Saved" showed in "Report - Writer" after \d+\.\d s$/u);
    expect(looks).toBe(2);
  });

  it("says NOT YET when the time runs out, and a window that is not open is not an error", async () => {
    const port = { desktopLook: () => Promise.reject(new Error('no window matches "export"; open: …')) } as unknown as DesktopPort;

    const waited = await DesktopWait.until(port, { text: "Done", window: "export", seconds: 0.01 }, null);

    expect(waited).toEqual({ met: false, said: 'NOT YET: "Done" has not shown in "export" after 0.01 s', window: null });
  });

  it("waits for a window to open, or to go", async () => {
    let calls = 0;
    const port = { desktopWindows: () => Promise.resolve(++calls > 1 ? [EDITOR, DIALOG] : [EDITOR]) } as unknown as DesktopPort;

    expect(await DesktopWait.until(port, { window: "export done" }, null)).toMatchObject({ met: true, window: 42 });

    const gone = await DesktopWait.until({ desktopWindows: () => Promise.resolve([EDITOR]) } as unknown as DesktopPort, { window: "export", gone: true }, null);

    expect(gone.said).toMatch(/^no window with "export" is open any more/u);
  });

  it("ends at once when the turn is stopped", async () => {
    const stop = new AbortController();
    stop.abort();

    const waited = await DesktopWait.until({ desktopLook: () => Promise.resolve(looked(EDITOR, "", 0)) } as unknown as DesktopPort, { text: "Never" }, null, stop.signal);

    expect(waited.said).toBe("NOT DONE: the turn was stopped while it waited");
  });
});

describe("the new desktop tools", () => {
  it("screen_wait answers like an action: what came, what changed and a picture of the window it found", async () => {
    const run = tools({
      desktopLook: () => Promise.resolve(looked(DIALOG, 'Window "Export done" (writer.exe)\n#1 button "OK"', 1)),
      desktopAfter: (request) => {
        expect(request).toEqual({ window: "42" });

        return Promise.resolve({ ...looked(DIALOG, 'Window "Export done" (writer.exe)\n#1 button "OK"', 1), shot: SHOT });
      },
    });

    const answer = await run("screen_wait", { text: "OK", window: "export done" });

    expect(answer).toMatchObject({ ok: true, data: { image: { dataBase64: SHOT.data } } });
    expect((answer as { summary: string }).summary).toMatch(/^"OK" showed in "Export done" after/u);
  });

  it("open_app makes the started program's window the one the next actions answer about", async () => {
    const asked: unknown[] = [];

    const run = tools({
      desktopOpenApp: (request) => {
        asked.push(request);

        return Promise.resolve({ done: 'started "Writer": its window "Report - Writer" (writer.exe) is in front', window: EDITOR });
      },
      desktopAfter: (request) => {
        asked.push(request);

        return Promise.resolve({ ...looked(EDITOR, 'Window "Report - Writer" (writer.exe)\n#1 menu item "File"', 1), shot: SHOT });
      },
    });

    const answer = await run("open_app", { name: "writer", args: " " });

    expect(asked).toEqual([{ name: "writer" }, { window: "41" }]);
    expect((answer as { summary: string }).summary).toContain('#1 menu item "File"');
  });

  it("screen_window lists without a picture, and acts on the last look's window", async () => {
    const asked: unknown[] = [];

    const run = tools({
      desktopLook: () => Promise.resolve(looked(EDITOR, 'Window "Report - Writer" (writer.exe)', 0)),
      desktopWindow: (request) => {
        asked.push(request);

        return Promise.resolve(request.action === "list" ? { done: "Windows, the one in front first:", window: null } : { done: 'left "Report - Writer": now 960×1040 at 0, 0', window: EDITOR });
      },
      desktopAfter: () => Promise.resolve({ ...looked(EDITOR, 'Window "Report - Writer" (writer.exe)', 0), shot: SHOT }),
    });

    expect(await run("screen_window", { do: "list" })).toEqual({ ok: true, summary: "Windows, the one in front first:" });

    await run("screen_look", {});
    const placed = await run("screen_window", { do: "left", screen: 2 });

    expect(asked[1]).toEqual({ action: "left", window: "41", screen: 2 });
    expect((placed as { summary: string }).summary).toMatch(/^left "Report - Writer": now 960×1040 at 0, 0\./u);
  });

  it("holds keys through a click of screen_act and of a step", async () => {
    const acted: unknown[] = [];

    const port = {
      desktopAct: (request: unknown) => {
        acted.push(request);

        return Promise.resolve("click at its place holding ctrl");
      },
    } as unknown as DesktopPort;

    await DesktopSteps.run(port, [{ n: 3 }, { n: 6, with: "ctrl" }]);

    expect(acted).toEqual([{ number: 3, action: "click" }, { number: 6, action: "click", with: "ctrl" }]);
    expect(DesktopSteps.check([{ wait: { text: "Saved" } }])).toBeNull();
    expect(DesktopSteps.check([{ wait: {} }])).toMatch(/^step 1 needs/u);
  });

  it("stops the steps at a wait that ran out", async () => {
    const port = { desktopLook: () => Promise.resolve(looked(EDITOR, "", 0)) } as unknown as DesktopPort;

    const done = await DesktopSteps.run(port, [{ wait: { text: "Saved", seconds: 0.01 } }, { n: 1 }], () => false, undefined, "41");

    expect(done).toMatch(/^NOT DONE: the steps stopped at step 1 of 2 \(NOT YET: "Saved" has not shown in "Report - Writer" after 0\.01 s\)/u);
  });
});

describe("ClipboardTool", () => {
  const context = { isCurrent: () => true } as never;

  it("reads long text a part at a time and starts no control session", async () => {
    let began = false;

    const tool = ClipboardTool.create({
      desktopBeginControl: () => {
        began = true;

        return Promise.resolve();
      },
      desktopClipboardRead: () => Promise.resolve({ kind: "text", text: "x".repeat(20_005) }),
    } as unknown as DesktopPort);

    const first = await tool.handle({}, context);

    expect((first as { summary: string }).summary).toMatch(/^Text on the clipboard \(20005 characters\):\nx+\n\(5 more characters; read on with from: 20000\)$/u);
    expect((await tool.handle({ from: 20_000 }, context) as { summary: string }).summary).toBe("Text on the clipboard (20005 characters, from 20000):\nxxxxx");
    expect(began).toBe(false);
  });

  it("does not read what a password manager concealed, and writes text or files", async () => {
    const written: unknown[] = [];

    const tool = ClipboardTool.create({
      desktopClipboardRead: () => Promise.resolve({ kind: "concealed" }),
      desktopClipboardWrite: (request: unknown) => {
        written.push(request);

        return Promise.resolve();
      },
    } as unknown as DesktopPort);

    expect((await tool.handle({ do: "read" }, context) as { summary: string }).summary).toMatch(/password manager/u);
    expect(await tool.handle({ do: "write", text: "hello" }, context)).toEqual({ ok: true, summary: "Put 5 characters of text on the clipboard." });
    expect(await tool.handle({ do: "write", files: ["C:/a.txt"] }, context)).toEqual({ ok: true, summary: "Put 1 file on the clipboard: C:/a.txt." });
    expect(written).toEqual([{ text: "hello" }, { files: ["C:/a.txt"] }]);
  });
});
