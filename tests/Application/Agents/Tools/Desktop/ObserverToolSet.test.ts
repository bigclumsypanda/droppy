import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { OBSERVER_CONFIG, OBSERVER_TUNING_DEFAULT } from "@/Application/Agents/Config/ObserverConfig";
import { HEAR_COMPUTER_SOUND } from "@/Application/Agents/Config/ToolSwitchConfig";
import { Observer } from "@/Application/Agents/Models/Observer";
import { ObserverFeed } from "@/Application/Agents/Tools/Desktop/ObserverFeed";
import { ObserverToolSet } from "@/Application/Agents/Tools/Desktop/ObserverToolSet";
import { ScreenPrint } from "@/Application/Agents/Tools/Desktop/ScreenPrint";
import type { ComputerSoundPort } from "@/Application/Ports/Interfaces/ComputerSoundPort";
import type { DesktopGlance } from "@/Application/Ports/Interfaces/DesktopGlance";
import type { DesktopPort } from "@/Application/Ports/Interfaces/DesktopPort";
import type { ComputerSoundEvent } from "@/Application/Speech/Interfaces/ComputerSoundEvent";

const DARK: readonly number[] = Array.from({ length: 256 }, () => 20);
const LIGHTER: readonly number[] = DARK.map((value, index) => (index < 40 ? 200 : value));

function glance(print: readonly number[], front = "Editor"): DesktopGlance
{
  return { data: "AAAA", width: 1024, height: 576, print, front };
}

function watcher(glances: readonly DesktopGlance[])
{
  const queue = [...glances];
  const last = glances[glances.length - 1] ?? glance(DARK);
  const desktopGlance = vi.fn(() => Promise.resolve(queue.shift() ?? last));
  const port = { desktopGlance } as unknown as DesktopPort;
  const observer = new Observer(() => undefined);

  // Droppy has just stopped speaking: each glance waits a full interval from now.
  const spokeAt = Date.now();

  observer.useVoice({ quiet: () => Promise.resolve(), silentSince: () => spokeAt, seconds: () => 5 });
  // The agent said it is watching in the same step as its first watch_screen.
  observer.announcement.requested(true);

  const tools = new ObserverToolSet({ feed: new ObserverFeed(port, observer), observer, chatId: "watch-chat" }).create();
  const call = (input: Record<string, unknown>) => tools[0]?.handle(input, { contextKey: "watch", isCurrent: () => true }) ?? Promise.reject(new Error("no tool"));
  const watch = () => call({});

  return { desktopGlance, observer, watch, stop: () => call({ stop: true }) };
}

describe("ScreenPrint", () => {
  it("tells a changed screen from the same one", () => {
    expect(ScreenPrint.differs(DARK, DARK.map((value) => value + 5))).toBe(false);
    expect(ScreenPrint.differs(DARK, LIGHTER)).toBe(true);
    expect(ScreenPrint.differs([], DARK)).toBe(true);
  });
});

describe("ObserverToolSet", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("begins observer mode and shows the screen the first time", async () => {
    const { observer, watch } = watcher([glance(DARK)]);
    const seen = watch();

    await vi.advanceTimersByTimeAsync(5000);

    expect(observer.activeIn("watch-chat")).toBe(true);
    expect(await seen).toMatchObject({ ok: true, data: { image: { mediaType: "image/jpeg" } } });
  });

  it("waits through glances of the same screen and shows the next change, with the window in front", async () => {
    const { desktopGlance, watch } = watcher([glance(DARK), glance(DARK), glance(DARK), glance(LIGHTER, "Browser")]);
    const first = watch();

    await vi.advanceTimersByTimeAsync(5000);
    await first;

    const next = watch();

    await vi.advanceTimersByTimeAsync(15_000);

    const outcome = await next;

    expect(outcome.ok && outcome.summary).toContain("Browser");
    expect(desktopGlance).toHaveBeenCalledTimes(4);
  });

  it("ends observer mode when asked to stop, without looking", async () => {
    const { desktopGlance, observer, watch, stop } = watcher([glance(DARK)]);
    const first = watch();

    await vi.advanceTimersByTimeAsync(5000);
    await first;

    expect((await stop()).ok).toBe(true);
    expect(observer.on).toBe(false);
    expect(desktopGlance).toHaveBeenCalledTimes(1);
  });

  it("counts the interval from Droppy's last word", async () => {
    const queue = [glance(DARK)];
    const desktopGlance = vi.fn(() => Promise.resolve(queue.shift() ?? glance(LIGHTER)));
    const observer = new Observer(() => undefined);
    let spokeAt = Date.now();

    observer.useVoice({ quiet: () => Promise.resolve(), silentSince: () => spokeAt, seconds: () => 5 });
    observer.announcement.requested(true);

    const [tool] = new ObserverToolSet({ feed: new ObserverFeed({ desktopGlance } as unknown as DesktopPort, observer), observer, chatId: "watch-pace" }).create();
    const seen = tool?.handle({}, { contextKey: "watch-pace", isCurrent: () => true });

    await vi.advanceTimersByTimeAsync(3000);
    spokeAt = Date.now();
    await vi.advanceTimersByTimeAsync(2500);

    expect(desktopGlance).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(3000);
    await seen;

    expect(desktopGlance).toHaveBeenCalledTimes(1);
  });

  it("says when nothing changed for a minute, without a picture", async () => {
    const { watch } = watcher([glance(DARK)]);
    const first = watch();

    await vi.advanceTimersByTimeAsync(5000);
    await first;

    const quiet = watch();

    await vi.advanceTimersByTimeAsync(65_000);

    const outcome = await quiet;

    expect(outcome.ok && outcome.summary).toContain("Nothing changed");
    expect(outcome).not.toHaveProperty("data");
  });

  it("has the agent say first that it watches, and watches once it has", async () => {
    const { desktopGlance, observer, watch } = watcher([glance(DARK)]);

    observer.announcement.requested(false);

    const asked = await watch();

    expect(asked.ok && asked.summary).toContain("tell the user in one short sentence that you are watching their screen now");
    expect(desktopGlance).not.toHaveBeenCalled();

    const reminded = await watch();

    expect(reminded.ok && reminded.summary).toContain("tell the user");
    expect(desktopGlance).not.toHaveBeenCalled();

    observer.announcement.spoke();

    const seen = watch();

    await vi.advanceTimersByTimeAsync(5000);

    expect(await seen).toMatchObject({ ok: true, data: { image: { mediaType: "image/jpeg" } } });
  });

  it("shows motion as a storyboard of the screen, nothing brought forward, and keeps it until told otherwise", async () => {
    const desktopGlance = vi.fn(() => Promise.resolve(glance(DARK)));
    const desktopFrames = vi.fn(() => Promise.resolve({ data: "BBBB", width: 800, height: 600, columns: 3, rows: 2, times: [0, 333, 1000, 1333], skipped: 2 }));
    const observer = new Observer(() => undefined);

    const spokeAt = Date.now();

    observer.useVoice({ quiet: () => Promise.resolve(), silentSince: () => spokeAt, seconds: () => 5 });
    observer.announcement.requested(true);

    const [tool] = new ObserverToolSet({ feed: new ObserverFeed({ desktopGlance, desktopFrames }, observer), observer, chatId: "watch-frames" }).create();
    const seen = tool?.handle({ frames: "storyboard", per_second: 3 }, { contextKey: "watch-frames", isCurrent: () => true });

    await vi.advanceTimersByTimeAsync(5000);

    const outcome = await seen;

    expect(desktopFrames).toHaveBeenCalledWith(expect.objectContaining({ screen: true, count: 6, everyMs: 333 }));
    expect(outcome).toMatchObject({ ok: true, data: { image: { dataBase64: "BBBB" } } });
    expect(outcome?.ok === true && outcome.summary).toContain("storyboard of 4 frames");
    expect(outcome?.ok === true && outcome.summary).toContain("2 more were the same as the frame before them and left out");
    expect(observer.frames).toEqual({ kind: "storyboard", perSecond: 3 });
  });

  it("recording on and on, a look brings the frames that changed since the last, without waiting for quiet", async () => {
    const observer = new Observer(() => undefined);
    const desktopGlance = vi.fn();
    const desktopFrames = vi.fn();
    const desktopRecordTake = vi.fn().mockResolvedValue({ sheet: { data: "CCCC", width: 10, height: 10, columns: 2, rows: 2, times: [0, 500, 1000], skipped: 4 }, newestAgo: 300, dropped: 0 });

    // Droppy still speaking: a recording look does not wait for it.
    observer.useVoice({ quiet: () => new Promise(() => undefined), silentSince: () => Date.now(), seconds: () => 2 });
    observer.announcement.requested(true);
    observer.announcement.spoke();
    observer.record(true);

    const [tool] = new ObserverToolSet({ feed: new ObserverFeed({ desktopGlance, desktopFrames, desktopRecordTake }, observer), observer, chatId: "watch-recorded" }).create();
    const seen = tool?.handle({}, { contextKey: "watch-recorded", isCurrent: () => true });

    await vi.advanceTimersByTimeAsync(2500);

    const outcome = await seen;

    expect(desktopGlance).not.toHaveBeenCalled();
    expect(outcome).toMatchObject({ ok: true, data: { image: { dataBase64: "CCCC" } } });
    expect(outcome?.ok === true && outcome.summary).toContain("3 frames that changed");
  });

  it("takes what the agent did not ask for from the user's setting at the moment of the look", async () => {
    const observer = new Observer(() => undefined);
    const desktopGlance = vi.fn().mockResolvedValue({ data: "AAAA", width: 10, height: 10, print: [1, 2, 3], front: "Tuned window" });
    const desktopFrames = vi.fn().mockResolvedValue({ data: "BBBB", width: 10, height: 10, columns: 2, rows: 1, times: [0, 250], skipped: 0 });
    let tuning = { ...OBSERVER_TUNING_DEFAULT, frames: 5, framesPerSecond: 2 };

    const spokeAt = Date.now();

    observer.useVoice({ quiet: () => Promise.resolve(), silentSince: () => spokeAt, seconds: () => 5, tuning: () => tuning });
    observer.announcement.requested(true);

    const [tool] = new ObserverToolSet({ feed: new ObserverFeed({ desktopGlance, desktopFrames }, observer), observer, chatId: "watch-tuned" }).create();
    const seen = tool?.handle({ frames: "storyboard" }, { contextKey: "watch-tuned", isCurrent: () => true });

    // Changed while it watches: the next look follows the new setting, the chat untouched.
    tuning = { ...tuning, frames: 8, framesPerSecond: 4, storyboardSide: 1600 };
    await vi.advanceTimersByTimeAsync(5000);
    await seen;

    expect(desktopFrames).toHaveBeenCalledWith(expect.objectContaining({ count: 8, everyMs: 250, maxSide: 1600 }));
  });
});

describe("ObserverToolSet hearing the computer's sound", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  function hearing(options: { readonly recognizerId?: string; readonly disabled?: ReadonlySet<string> } = {})
  {
    let hear: (event: ComputerSoundEvent) => void = () => undefined;

    const start = vi.fn((_request: unknown, onEvent: (event: ComputerSoundEvent) => void) => {
      hear = onEvent;

      return Promise.resolve({ session: 7, ownVoiceExcluded: true });
    });

    const cut = vi.fn(() => Promise.resolve("and the rest"));
    const port: ComputerSoundPort = { startComputerSound: start, cutComputerSound: cut, stopComputerSound: vi.fn(() => Promise.resolve()) };
    const observer = new Observer(() => undefined);

    observer.useVoice({ quiet: () => Promise.resolve(), silentSince: () => Date.now(), seconds: () => 600 });
    observer.useHearing({ port, recognizer: () => ({ id: options.recognizerId ?? "whisper-turbo", language: "auto" }), droppySpeaking: () => false });

    const desktopGlance = vi.fn(() => Promise.resolve(glance(DARK)));
    const [tool] = new ObserverToolSet({ feed: new ObserverFeed({ desktopGlance } as unknown as DesktopPort, observer), observer, chatId: "watch-sound" }).create();
    const disabled = options.disabled ?? new Set<string>();

    const call = (input: Record<string, unknown>) =>
      tool?.handle(input, { contextKey: "watch-sound", isCurrent: () => true, isDisabled: (name) => disabled.has(name) }) ?? Promise.reject(new Error("no tool"));

    return { start, cut, observer, call, hear: (event: ComputerSoundEvent) => hear(event) };
  }

  it("announces watching and hearing in one sentence, then hands over what was said, marked as the computer's", async () => {
    const { start, observer, call, hear } = hearing();
    const asked = await call({ sound: true });

    expect(start).toHaveBeenCalledWith({ recognizerId: "whisper-turbo", language: "auto" }, expect.any(Function));
    expect(asked.ok && asked.summary).toContain("in the same sentence, that you are also listening to their computer's sound");

    observer.announcement.spoke();

    const heard = call({});

    hear({ finals: ["Welcome back to the channel."], speaking: false, ended: null });
    await vi.advanceTimersByTimeAsync(OBSERVER_CONFIG.soundEveryMs + 500);

    const outcome = await heard;

    expect(outcome.ok && outcome.summary).toContain("Heard from the computer's sound");
    expect(outcome.ok && outcome.summary).toContain("not the user speaking to you");
    expect(outcome.ok && outcome.summary).toContain("«Welcome back to the channel.»");
  });

  it("gives a phrase that runs on three seconds to end, then cuts it, and never sends a phrase twice", async () => {
    const { cut, observer, call, hear } = hearing();

    observer.announcement.requested(true);

    const first = call({ sound: true });

    await vi.advanceTimersByTimeAsync(0);
    hear({ finals: ["First words."], speaking: true, ended: null });
    await vi.advanceTimersByTimeAsync(OBSERVER_CONFIG.soundEveryMs + 1000);
    expect(cut).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(2500);

    const outcome = await first;

    expect(cut).toHaveBeenCalledWith(7);
    expect(outcome.ok && outcome.summary).toContain("«First words. and the rest»");

    const second = call({});

    hear({ finals: ["Then more."], speaking: false, ended: null });
    await vi.advanceTimersByTimeAsync(OBSERVER_CONFIG.soundEveryMs + 500);

    const next = await second;

    expect(next.ok && next.summary).toContain("«Then more.»");
    expect(next.ok && next.summary).not.toContain("First words");
  });

  it("goes on watching without the sound when hearing it is switched off, and says what is available", async () => {
    const { start, call } = hearing({ disabled: new Set([HEAR_COMPUTER_SOUND]) });
    const asked = await call({ sound: true });

    expect(start).not.toHaveBeenCalled();
    expect(asked.ok && asked.summary).toContain("watch_screen with sound: true is not available here");
    expect(asked.ok && asked.summary).toContain("try what is available instead: watch_screen");
    expect(asked.ok && asked.summary).toContain("Observer mode is on.");
  });

  it("cannot hear without a recognizer chosen, and says so with what is available", async () => {
    const { start, call } = hearing({ recognizerId: "" });
    const asked = await call({ sound: true });

    expect(start).not.toHaveBeenCalled();
    expect(asked.ok && asked.summary).toContain("no speech recognizer is chosen");
    expect(asked.ok && asked.summary).toContain("observer mode goes on with what is available");
  });
});
