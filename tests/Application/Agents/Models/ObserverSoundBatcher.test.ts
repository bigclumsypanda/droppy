import { describe, expect, it } from "vitest";

import { ObserverSoundBatcher } from "@/Application/Agents/Models/ObserverSoundBatcher";

const TIMING = { everyMs: 10_000, graceMs: 3000 };

describe("ObserverSoundBatcher", () => {
  it("sends nothing for silence, and gives a phrase that begins later its full ten seconds", () => {
    const batcher = new ObserverSoundBatcher(0, TIMING);

    expect(batcher.decide(10_000)).toBe("wait");
    expect(batcher.take(10_000)).toBeNull();

    batcher.heard([], true);
    expect(batcher.decide(15_000)).toBe("wait");
    // Ten quiet seconds passed at 10 s: the cut comes 13 s after that, not at once.
    expect(batcher.decide(22_000)).toBe("wait");
  });

  it("sends at ten seconds what ended before, and at the pause what was still being said", () => {
    const batcher = new ObserverSoundBatcher(0, TIMING);

    batcher.heard(["Hello there."], false);
    expect(batcher.decide(9000)).toBe("wait");
    expect(batcher.decide(10_000)).toBe("send");
    expect(batcher.take(10_000)).toEqual({ text: "Hello there.", seconds: 10 });

    batcher.heard(["One."], true);
    expect(batcher.decide(20_500)).toBe("wait");
    batcher.heard(["Two."], false);
    expect(batcher.decide(21_000)).toBe("send");
    expect(batcher.take(21_000)).toEqual({ text: "One. Two.", seconds: 11 });
  });

  it("cuts a phrase that runs past the grace, and sends each phrase once", () => {
    const batcher = new ObserverSoundBatcher(0, TIMING);

    batcher.heard(["Before."], true);
    expect(batcher.decide(12_999)).toBe("wait");
    expect(batcher.decide(13_000)).toBe("cut");

    batcher.cutDone("so far");
    expect(batcher.take(13_000)).toEqual({ text: "Before. so far", seconds: 13 });
    expect(batcher.take(13_500)).toBeNull();
  });
});
