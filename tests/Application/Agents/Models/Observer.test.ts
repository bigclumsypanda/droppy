import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { OBSERVER_CONFIG } from "@/Application/Agents/Config/ObserverConfig";
import { Observer } from "@/Application/Agents/Models/Observer";

describe("Observer", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("begins with the first glance in a chat and holds Droppy until it stops", () => {
    const hold = vi.fn();
    const observer = new Observer(hold);

    observer.watched("observer-chat");
    observer.watched("observer-chat");

    expect(observer.activeIn("observer-chat")).toBe(true);
    expect(hold).toHaveBeenCalledTimes(1);
    expect(hold).toHaveBeenLastCalledWith(true);

    observer.stop();

    expect(observer.on).toBe(false);
    expect(hold).toHaveBeenLastCalledWith(false);
  });

  it("reminds an agent that only spoke to go on watching, in its own chat only", () => {
    const observer = new Observer(() => undefined);

    expect(observer.goesOn("observer-nudge")).toBe(false);

    observer.watched("observer-nudge");

    expect(observer.goesOn("observer-nudge")).toBe(true);
    expect(observer.goesOn("observer-nudge")).toBe(true);
    expect(observer.goesOn("observer-other")).toBe(false);
  });

  it("ends with a turn that finished, and with a turn of another chat", () => {
    const observer = new Observer(() => undefined);

    observer.watched("observer-done");
    observer.turnEnded("observer-done", observer.turnStarted("observer-done"), { watching: true, outOfSteps: false, cancelled: false });

    expect(observer.on).toBe(false);

    observer.watched("observer-first");
    observer.turnStarted("observer-second");

    expect(observer.on).toBe(false);
  });

  it("waits a moment after a turn the user cut into, and goes on when their next turn comes", () => {
    const observer = new Observer(() => undefined);

    observer.watched("observer-cut");
    observer.turnEnded("observer-cut", observer.turnStarted("observer-cut"), { watching: true, outOfSteps: false, cancelled: true });
    vi.advanceTimersByTime(OBSERVER_CONFIG.graceMs - 1000);

    const next = observer.turnStarted("observer-cut");

    vi.advanceTimersByTime(OBSERVER_CONFIG.graceMs);

    expect(observer.activeIn("observer-cut")).toBe(true);

    observer.turnEnded("observer-cut", next, { watching: true, outOfSteps: false, cancelled: true });
    vi.advanceTimersByTime(OBSERVER_CONFIG.graceMs);

    expect(observer.on).toBe(false);
  });

  it("keeps the screen as the user began to speak for their next turn, once, and only while it watches", () => {
    const observer = new Observer(() => undefined);
    const picture = { mediaType: "image/jpeg", dataBase64: "c3Bva2Vu" };

    observer.heardUser(picture);

    expect(observer.takeSpokenScreen()).toBeNull();

    observer.watched("observer-spoken");
    observer.heardUser(picture);

    expect(observer.takeSpokenScreen()).toEqual(picture);
    expect(observer.takeSpokenScreen()).toBeNull();

    observer.heardUser(picture);
    vi.advanceTimersByTime(OBSERVER_CONFIG.spokenScreenMs + 1000);

    expect(observer.takeSpokenScreen()).toBeNull();
  });

  it("lets a cut-short turn that ends after the user's turn began change nothing", () => {
    const observer = new Observer(() => undefined);

    observer.watched("observer-late");

    const cut = observer.turnStarted("observer-late");

    observer.turnStarted("observer-late");
    observer.turnEnded("observer-late", cut, { watching: true, outOfSteps: false, cancelled: true });
    vi.advanceTimersByTime(OBSERVER_CONFIG.graceMs * 2);

    expect(observer.activeIn("observer-late")).toBe(true);
  });

  it("asks for a new turn when a watching turn ran out of steps", () => {
    const observer = new Observer(() => undefined);
    const goOn = vi.fn();

    observer.onContinue(goOn);
    observer.watched("observer-long");

    expect(observer.turnEnded("observer-long", observer.turnStarted("observer-long"), { watching: true, outOfSteps: true, cancelled: false })).toBe(true);
    expect(goOn).toHaveBeenCalledWith("observer-long");
    expect(observer.activeIn("observer-long")).toBe(true);
  });
});
