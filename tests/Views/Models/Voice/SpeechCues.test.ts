import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { WhiteboardCues } from "@/Views/Models/Voice/Interfaces/WhiteboardCues";
import { SpeechCues } from "@/Views/Models/Voice/SpeechCues";

describe("SpeechCues", () => {
  let seen: WhiteboardCues[];
  let cues: SpeechCues;

  beforeEach(() => {
    vi.useFakeTimers();
    seen = [];
    cues = new SpeechCues((state) => seen.push(state));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("closes at a turn's start and opens what follows each say as it begins to sound", () => {
    cues.begin();
    cues.queue("say-1", 200);
    cues.queue("say-1", 900);
    cues.queue("say-2", 1500);

    expect(seen.at(-1)).toEqual({ turn: 1, open: false, started: [] });

    vi.advanceTimersByTime(200);
    expect(seen.at(-1)).toEqual({ turn: 1, open: false, started: ["say-1"] });

    vi.advanceTimersByTime(1300);
    expect(seen.at(-1)).toEqual({ turn: 1, open: false, started: ["say-1", "say-2"] });
  });

  it("opens the whole turn once it ended and its last speech began", () => {
    cues.begin();
    cues.queue("say-1", 300);
    cues.end();

    expect(seen.at(-1)?.open).toBe(false);

    vi.advanceTimersByTime(300);
    expect(seen.at(-1)).toMatchObject({ turn: 1, open: true });
  });

  it("opens at once for a turn that ended without a word, and when the user cuts it short", () => {
    cues.begin();
    cues.end();
    expect(seen.at(-1)).toMatchObject({ turn: 1, open: true });

    cues.begin();
    cues.queue("say-1", 5000);
    cues.release();
    expect(seen.at(-1)).toMatchObject({ turn: 2, open: true });

    vi.advanceTimersByTime(5000);
    expect(seen.at(-1)).toMatchObject({ turn: 2, open: true, started: [] });
  });

  it("forgets the previous turn's speech when the next one starts", () => {
    cues.begin();
    cues.queue("say-1", 0);
    vi.advanceTimersByTime(0);
    cues.begin();

    expect(seen.at(-1)).toEqual({ turn: 2, open: false, started: [] });
  });
});
