import { describe, expect, it } from "vitest";

import { SpokenTurns } from "@/Views/Models/Voice/SpokenTurns";

describe("SpokenTurns", () => {
  it("answers a spoken request by voice, a typed one without listening, and a pick the way the last request went", () => {
    const turns = new SpokenTurns();

    turns.turnStarted();
    expect(turns.answeringVoice).toBe(false);

    turns.spoke();
    turns.turnStarted();
    expect(turns.answeringVoice).toBe(true);

    turns.picked();
    turns.turnStarted();
    expect(turns.answeringVoice).toBe(true);

    turns.turnStarted();
    expect(turns.answeringVoice).toBe(false);

    turns.spoke();
    turns.turnStarted();
    turns.reset();
    expect(turns.answeringVoice).toBe(false);
  });
});
