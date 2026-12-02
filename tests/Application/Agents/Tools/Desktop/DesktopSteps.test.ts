import { describe, expect, it } from "vitest";

import { DesktopSteps } from "@/Application/Agents/Tools/Desktop/DesktopSteps";
import type { DesktopPort } from "@/Application/Ports/Interfaces/DesktopPort";

describe("DesktopSteps", () => {
  it("does acts, pointer moves and keys in order and stops at the first that fails", async () => {
    const calls: string[] = [];

    const port = {
      desktopAct: (request: { readonly number?: number; readonly name?: string; readonly action: string }) => {
        calls.push(`act ${request.number ?? request.name} ${request.action}`);

        return request.name === "Missing" ? Promise.reject(new Error("no such thing")) : Promise.resolve("click at its place");
      },
      desktopPointer: (request: { readonly x: number; readonly toX?: number; readonly action: string }) => {
        calls.push(`pointer ${request.x} ${request.action} ${request.toX ?? ""}`.trim());

        return Promise.resolve("dragged");
      },
      desktopKeys: (request: { readonly keys?: string }) => {
        calls.push(`keys ${request.keys}`);

        return Promise.resolve("pressed");
      },
    } as unknown as DesktopPort;

    expect(DesktopSteps.check([{ n: 1 }, { foo: 1 }])).toBe("step 2 needs n or name, x and y, keys, text or layout, or wait");
    expect(DesktopSteps.check([])).not.toBeNull();

    const told = await DesktopSteps.run(port, [{ n: 27 }, { x: 400, y: 300, do: "drag", toX: 520, toY: 380 }, { keys: "ctrl+s" }, { name: "Missing" }, { n: 3 }]);

    expect(calls).toEqual(["act 27 click", "pointer 400 drag 520", "keys ctrl+s", "act Missing click"]);

    expect(told).toBe(
      "NOT DONE: the steps stopped at step 4 of 5 (no such thing). Look at the picture before going on.\n1. click at its place\n2. dragged\n3. pressed\n4. failed: no such thing; the steps after it were not done",
    );
  });

  it("refuses a step whose tool the user switched off, and does none after it", async () => {
    const calls: string[] = [];

    const port = {
      desktopAct: () => {
        calls.push("act");

        return Promise.resolve("click at its place");
      },
      desktopPointer: () => {
        calls.push("pointer");

        return Promise.resolve("click at 1, 1");
      },
    } as unknown as DesktopPort;

    const done = await DesktopSteps.run(port, [{ n: 3 }, { x: 1, y: 1 }, { n: 4 }], (name) => name === "screen_point");

    expect(calls).toEqual(["act"]);
    expect(done).toContain("2. failed: screen_point is not available here");
  });

  it("does no step after the turn was stopped", async () => {
    const calls: string[] = [];
    const stop = new AbortController();

    const port = {
      desktopKeys: (request: { readonly keys?: string }) => {
        calls.push(`keys ${request.keys}`);
        stop.abort();

        return Promise.resolve("pressed");
      },
    } as unknown as DesktopPort;

    const told = await DesktopSteps.run(port, [{ keys: "ctrl+c" }, { keys: "ctrl+v" }], () => false, stop.signal);

    expect(calls).toEqual(["keys ctrl+c"]);
    expect(told).toBe("NOT DONE: the turn was stopped after step 1 of 2; the steps after it were not done.\n1. pressed");
  });
});
