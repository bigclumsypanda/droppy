import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { LauncherSession } from "@/Views/Models/Launcher/LauncherSession";
import { LauncherSummons } from "@/Views/Models/Launcher/LauncherSummons";
import { ShortcutKeys } from "@/Views/Models/Launcher/ShortcutKeys";
import type { VoicePhase, VoiceSnapshot } from "@/Views/Models/Voice/Interfaces/VoiceSnapshot";

function voiceStub()
{
  const listeners = new Set<() => void>();

  let snapshot: VoiceSnapshot = {
    phase: "idle",
    listening: false,
    heard: { finals: [], partial: "", speaking: false },
    sentences: [],
    cues: { turn: 0, open: true, started: [] },
    error: null,
  };

  const change = (patch: Partial<VoiceSnapshot>): void => {
    snapshot = { ...snapshot, ...patch };

    for (const listener of [...listeners]) {
      listener();
    }
  };

  return {
    change,
    phase: (phase: VoicePhase) => change({ phase }),
    voice: {
      level: () => 0,
      snapshot: () => snapshot,
      subscribe: (listener: () => void) => {
        listeners.add(listener);

        return () => listeners.delete(listener);
      },
      toggleListening: vi.fn(() => {
        change({ listening: !snapshot.listening });

        return Promise.resolve();
      }),
    },
  };
}

function session(listens = true)
{
  const stub = voiceStub();
  const holdDroppy = vi.fn(() => Promise.resolve());
  const dismissLauncher = vi.fn(() => Promise.resolve());
  const feedLauncher = vi.fn();
  const ask = vi.fn();

  const launcher = new LauncherSession({
    voice: stub.voice,
    launcher: { feedLauncher, dismissLauncher },
    overlay: { holdDroppy },
    ask,
    listens: () => listens,
    handsFree: () => false,
    inputOn: () => true,
    theme: () => ({ className: "dark", style: "" }),
    commands: () => [],
    place: () => ({ project: null, agent: null }),
    recalled: () => [],
  });

  return { stub, launcher, holdDroppy, dismissLauncher, feedLauncher, ask };
}

describe("LauncherSession", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("opens the microphone and holds Droppy as the bar comes, and closes what it opened when nothing was asked", async () => {
    const { stub, launcher, holdDroppy } = session();

    // Heard twice, as every window hears the event: still one summons, and the microphone it opened is still its own.
    await launcher.summoned();
    await launcher.summoned();

    expect(stub.voice.snapshot().listening).toBe(true);
    expect(holdDroppy).toHaveBeenLastCalledWith("answer", true);

    await launcher.dismissed();

    expect(stub.voice.snapshot().listening).toBe(false);
    expect(holdDroppy).toHaveBeenLastCalledWith("answer", false);
  });

  it("leaves a microphone the user had open, and opens none when they do not want it", async () => {
    const open = session();

    open.stub.change({ listening: true });
    await open.launcher.summoned();
    await open.launcher.dismissed();

    expect(open.stub.voice.snapshot().listening).toBe(true);

    const quiet = session(false);

    await quiet.launcher.summoned();

    expect(quiet.stub.voice.toggleListening).not.toHaveBeenCalled();
  });

  it("sends what was typed and holds Droppy until it has answered", async () => {
    const { stub, launcher, holdDroppy, ask } = session();

    await launcher.summoned();
    launcher.submitted({ text: "What is on my calendar?", picture: null, newChat: false });
    await launcher.dismissed();

    expect(ask).toHaveBeenCalledWith({ text: "What is on my calendar?", picture: null, newChat: false });
    expect(holdDroppy).toHaveBeenLastCalledWith("answer", true);
    // Written, not said: the microphone the bar opened closes.
    expect(stub.voice.snapshot().listening).toBe(false);

    stub.phase("thinking");
    stub.phase("speaking");
    stub.phase("listening");

    expect(holdDroppy).toHaveBeenLastCalledWith("answer", false);
  });

  it("feeds the bar what is heard, and lets it go once what was said went out", async () => {
    const { stub, launcher, feedLauncher, dismissLauncher } = session();

    await launcher.summoned();
    stub.change({ heard: { finals: ["open my"], partial: "mail", speaking: true } });
    vi.advanceTimersByTime(100);

    expect(feedLauncher).toHaveBeenLastCalledWith({
      listening: true,
      inputOn: true,
      heard: "open my mail",
      level: 0,
      speaking: false,
      theme: { className: "dark", style: "" },
      commands: [],
      place: { project: null, agent: null },
      recalled: [],
    });

    stub.phase("thinking");
    vi.advanceTimersByTime(100);

    expect(dismissLauncher).toHaveBeenCalledWith(true);
  });

  it("does not take a turn already going when summoned for what was said in the bar", async () => {
    const { stub, launcher, dismissLauncher } = session();

    stub.phase("thinking");
    await launcher.summoned();
    vi.advanceTimersByTime(200);

    expect(dismissLauncher).not.toHaveBeenCalled();

    stub.change({ phase: "listening", heard: { finals: ["open my notes"], partial: "", speaking: false } });
    vi.advanceTimersByTime(100);
    stub.phase("thinking");
    vi.advanceTimersByTime(100);

    expect(dismissLauncher).toHaveBeenCalledWith(true);
  });

  it("stays up, what is typed in it kept, when a turn starts for anything but what was said in it", async () => {
    const { stub, launcher, dismissLauncher } = session();

    await launcher.summoned();
    stub.phase("listening");
    vi.advanceTimersByTime(100);
    // Observer mode, a queued message or news starts a turn while the user types: nothing was heard in the bar.
    stub.phase("thinking");
    vi.advanceTimersByTime(200);

    expect(dismissLauncher).not.toHaveBeenCalled();
  });

  it("closes the microphone it opened as soon as the user starts to type, and keeps one said aloud", async () => {
    const written = session();

    await written.launcher.summoned();
    written.launcher.typing();

    expect(written.stub.voice.snapshot().listening).toBe(false);

    // Typed and sent: nothing opens it again.
    written.launcher.submitted({ text: "Open my notes", picture: null, newChat: false });
    await written.launcher.dismissed();

    expect(written.stub.voice.snapshot().listening).toBe(false);

    const spoken = session();

    await spoken.launcher.summoned();
    spoken.stub.change({ heard: { finals: ["open my notes"], partial: "", speaking: false } });
    spoken.stub.phase("thinking");
    vi.advanceTimersByTime(100);
    await spoken.launcher.dismissed();

    expect(spoken.stub.voice.snapshot().listening).toBe(true);
  });

  it("lets Droppy go when an ask starts no turn at all", async () => {
    const { launcher, holdDroppy } = session();

    await launcher.summoned();
    launcher.submitted({ text: "Hello", picture: null, newChat: false });
    vi.advanceTimersByTime(20_000);

    expect(holdDroppy).toHaveBeenLastCalledWith("answer", false);
  });
});

describe("LauncherSummons", () => {
  it("puts the user's setting in the native side's words", () => {
    const base = {
      knockKey: "ControlRight",
      knockTimes: 4,
      shortcut: "Ctrl+Alt+Space",
      listen: true,
      observerShortcut: "Ctrl+Alt+KeyC",
      recordShortcut: "",
      screenshotShortcut: "",
      stopShortcut: "",
      listenShortcut: "",
    } as const;

    expect(LauncherSummons.of({ ...base, summon: "knock" })).toEqual({ kind: "knock", key: "ControlRight", times: 4 });
    expect(LauncherSummons.of({ ...base, summon: "shortcut" })).toEqual({ kind: "shortcut", keys: "Ctrl+Alt+Space" });
    expect(LauncherSummons.of({ ...base, summon: "off" })).toEqual({ kind: "off" });
  });
});

describe("ShortcutKeys", () => {
  const press = (code: string, key: string, modifiers: Partial<Record<"ctrlKey" | "altKey" | "shiftKey" | "metaKey", boolean>> = {}) => ({
    code,
    key,
    ctrlKey: false,
    altKey: false,
    shiftKey: false,
    metaKey: false,
    ...modifiers,
  });

  it("makes a shortcut of modifiers and a key by its place on the keyboard", () => {
    expect(ShortcutKeys.fromPress(press("Space", " ", { ctrlKey: true, altKey: true }))).toBe("Ctrl+Alt+Space");
    expect(ShortcutKeys.fromPress(press("KeyK", "л", { shiftKey: true, metaKey: true }))).toBe("Shift+Super+KeyK");
    expect(ShortcutKeys.fromPress(press("F9", "F9"))).toBe("F9");
  });

  it("waits while only modifiers are held, and takes a single key too", () => {
    expect(ShortcutKeys.fromPress(press("ControlLeft", "Control", { ctrlKey: true }))).toBeNull();
    expect(ShortcutKeys.fromPress(press("KeyA", "a"))).toBe("KeyA");
    expect(ShortcutKeys.keyOf(press("ControlRight", "Control", { ctrlKey: true }))).toBe("ControlRight");
  });
});
