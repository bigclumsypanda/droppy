import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { DEFAULT_SPEECH_PREFERENCE } from "@/Application/Preferences/Config/SpeechPreferenceConfig";
import type { ChatAsk } from "@/Views/Models/Chat/Navigation/Interfaces/ChatAsk";
import { DROPPY_NOTICE_REST, DROPPY_NOTICE_SETTLE, DROPPY_NOTICE_UNANSWERED } from "@/Views/Models/Voice/Config/DroppyNoticeTimes";
import { DroppyNotices } from "@/Views/Models/Voice/DroppyNotices";
import { DroppyTaps } from "@/Views/Models/Voice/DroppyTaps";

describe("DroppyNotices", () => {
  let asked: ChatAsk[];
  let current = DEFAULT_SPEECH_PREFERENCE;
  let answering = false;
  let listeners: (() => void)[] = [];
  let hushes: boolean[] = [];

  /** The agent starts or stops thinking and speaking. */
  const answer = (on: boolean): void => {
    answering = on;

    for (const listener of listeners) {
      listener();
    }
  };

  const notices = (): DroppyNotices =>
    new DroppyNotices({
      get current()
      {
        return current;
      },
    }, {
      ask: (ask) => void asked.push(ask as ChatAsk),
    }, {
      answering: () => answering,
      watch: (listener) => {
        listeners.push(listener);

        return () => {
          listeners = listeners.filter((other) => other !== listener);
        };
      },
      hush: (on) => void hushes.push(on),
    });

  beforeEach(() => {
    vi.useFakeTimers();
    asked = [];
    current = DEFAULT_SPEECH_PREFERENCE;
    answering = false;
    listeners = [];
    hushes = [];
  });

  afterEach(() => vi.useRealTimers());

  it("tells a move soon after the drop, with a quick correction in it, and nothing while it is held", () => {
    const told = notices();

    told.dragged(null);
    told.dragged({ from: "bottom right", to: "middle", shaken: false });
    vi.advanceTimersByTime(DROPPY_NOTICE_SETTLE.moved / 2);
    told.dragged(null);
    vi.advanceTimersByTime(DROPPY_NOTICE_SETTLE.moved * 3);
    expect(asked).toHaveLength(0);

    told.dragged({ from: "middle", to: "top left", shaken: false });
    vi.advanceTimersByTime(DROPPY_NOTICE_SETTLE.moved - 1);
    expect(asked).toHaveLength(0);
    vi.advanceTimersByTime(1);
    expect(asked).toHaveLength(1);
    expect(asked[0]?.notice).toBe(true);
    expect(asked[0]?.text).toBe("[Not a request: the user just dragged you from the bottom right to the top left of the screen. React to them in a few words.]");
    expect(told.current).toBe("answering");
  });

  it("tells nothing of what is done while it answers and for a while after its last word, then is open again", () => {
    const told = notices();

    told.dragged({ from: "bottom", to: "left", shaken: false });
    vi.advanceTimersByTime(DROPPY_NOTICE_SETTLE.moved);
    answer(true);
    expect(hushes).toEqual([true]);

    // Small corrections while it thinks and speaks: not told, not queued.
    told.poked(true, 10_000);
    told.poked(true, 10_200);
    told.dragged({ from: "left", to: "top", shaken: false });
    vi.advanceTimersByTime(20_000);
    answer(false);
    expect(told.current).toBe("resting");
    expect(hushes).toEqual([true, false]);

    told.dragged({ from: "top", to: "bottom", shaken: true });
    vi.advanceTimersByTime(DROPPY_NOTICE_REST);
    expect(asked).toHaveLength(1);
    expect(told.current).toBe("open");

    told.poked(true, 50_000);
    vi.advanceTimersByTime(DROPPY_NOTICE_SETTLE.tripleClick);
    expect(asked).toHaveLength(2);
    expect(asked[1]?.text).toContain("clicked you 3 times in a row");
    expect(asked[1]?.opens).toBe(true);
  });

  it("waits for the work under way to end when told while the agent was busy with something else", () => {
    const told = notices();

    answer(true);
    told.dragged({ from: "top", to: "bottom", shaken: false });
    vi.advanceTimersByTime(DROPPY_NOTICE_SETTLE.moved + DROPPY_NOTICE_UNANSWERED * 2);
    expect(asked).toHaveLength(1);
    expect(told.current).toBe("answering");

    answer(false);
    expect(told.current).toBe("resting");
  });

  it("counts a notice nobody answers as answered after a while", () => {
    const told = notices();

    told.poked(false, 0);
    vi.advanceTimersByTime(DROPPY_NOTICE_SETTLE.tripleClick + DROPPY_NOTICE_UNANSWERED);
    expect(told.current).toBe("resting");
    vi.advanceTimersByTime(DROPPY_NOTICE_REST);
    expect(told.current).toBe("open");
  });

  it("tells a shake instead of the move it was, and the clicks of a run together", () => {
    const told = notices();

    told.poked(true, 0);
    told.poked(true, 300);
    told.poked(true, 1200);
    told.dragged(null);
    told.dragged({ from: "left", to: "right", shaken: true });
    vi.advanceTimersByTime(DROPPY_NOTICE_SETTLE.shaken);

    expect(asked[0]?.text).toBe("[Not a request: the user just clicked you 7 times in a row, then shook you hard while dragging you. React to them in a few words.]");
  });

  it("tells a resize after it settled, and nothing for a size put back or the first size heard", () => {
    const told = notices();

    told.sized(130);
    told.sized(160);
    told.sized(130);
    vi.advanceTimersByTime(DROPPY_NOTICE_SETTLE.resized);
    expect(asked).toHaveLength(0);

    told.sized(75);
    vi.advanceTimersByTime(DROPPY_NOTICE_SETTLE.resized);
    expect(asked[0]?.text).toContain("smaller (130% to 75%)");
    expect(asked[0]?.opens).toBe(false);
  });

  it("tells nothing the user switched off, and the rest of the run without it", () => {
    current = { ...DEFAULT_SPEECH_PREFERENCE, interactions: { ...DEFAULT_SPEECH_PREFERENCE.interactions, tripleClick: false } };

    const told = notices();

    told.poked(true);
    vi.advanceTimersByTime(DROPPY_NOTICE_SETTLE.tripleClick);
    expect(asked).toHaveLength(0);
    expect(told.current).toBe("open");

    told.poked(true);
    told.dragged({ from: "top", to: "bottom", shaken: false });
    vi.advanceTimersByTime(DROPPY_NOTICE_SETTLE.moved);
    expect(asked[0]?.text).toBe("[Not a request: the user just dragged you from the top to the bottom of the screen. React to them in a few words.]");
  });
});

describe("DroppyTaps", () => {
  it("numbers the clicks of a quick series and starts over after a pause", () => {
    const taps = new DroppyTaps();

    expect([taps.tap(0), taps.tap(300), taps.tap(600), taps.tap(900), taps.tap(5000)]).toEqual([1, 2, 3, 4, 1]);
  });
});
