import { describe, expect, it } from "vitest";

import { CaptionWindow } from "@/Views/Models/Voice/CaptionWindow";
import type { SpokenSentence } from "@/Views/Models/Voice/Interfaces/SpokenSentence";

function sentence(id: string, startsAt: number, duration = 2): SpokenSentence
{
  return { id, source: "say-1", emotion: "neutral", text: id, startsAt, duration, words: [] };
}

describe("CaptionWindow", () => {
  const queued = [sentence("a", 0), sentence("b", 2), sentence("c", 4), sentence("d", 6), sentence("e", 8)];

  it("shows the sentence being said, not the newest one queued", () => {
    expect(CaptionWindow.current(queued, 0.5)?.id).toBe("a");
    expect(CaptionWindow.current(queued, 4.1)?.id).toBe("c");
    expect(CaptionWindow.current(queued, 30)?.id).toBe("e");
  });

  it("shows the first sentence before it has started, and nothing with none", () => {
    expect(CaptionWindow.current([sentence("a", 5)], 1)?.id).toBe("a");
    expect(CaptionWindow.current([], 1)).toBeNull();
  });

  it("takes a still caption (one with no time of its own) as said", () => {
    expect(CaptionWindow.current([sentence("still", -1, 0)], 0)?.id).toBe("still");
  });

  it("keeps the sentence just said in view before the one being said", () => {
    expect(CaptionWindow.visible(queued, "a").map((said) => said.id)).toEqual(["a"]);
    expect(CaptionWindow.visible(queued, "c").map((said) => said.id)).toEqual(["b", "c"]);
    // A sentence that is gone (another turn began) falls back to the first one.
    expect(CaptionWindow.visible(queued, "gone").map((said) => said.id)).toEqual(["a"]);
    expect(CaptionWindow.visible([], null)).toEqual([]);
  });

  it("drops only sentences that are over, keeping the last few of them", () => {
    expect(CaptionWindow.kept(queued, 1, 1)).toBe(queued);
    expect(CaptionWindow.kept(queued, 6.5, 1).map((said) => said.id)).toEqual(["c", "d", "e"]);
    expect(CaptionWindow.kept(queued, 100, 2).map((said) => said.id)).toEqual(["d", "e"]);
  });
});
