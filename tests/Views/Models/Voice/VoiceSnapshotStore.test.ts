import { describe, expect, it } from "vitest";

import type { SpokenSentence } from "@/Views/Models/Voice/Interfaces/SpokenSentence";
import { VoiceSnapshotStore } from "@/Views/Models/Voice/VoiceSnapshotStore";

function sentence(id: string, startsAt: number, duration: number): SpokenSentence
{
  return { id, source: "say-1", emotion: "neutral", text: id, startsAt, duration, words: [] };
}

describe("VoiceSnapshotStore", () => {
  it("adds a sentence Droppy says, and lets one generated in parts take its own place again", () => {
    const store = new VoiceSnapshotStore();

    store.say(sentence("1-1", 0, 3), 0);
    store.say(sentence("1-2", 3, 4), 0);
    store.say(sentence("1-2", 3, 2.5), 0);

    expect(store.current.phase).toBe("speaking");
    expect(store.current.sentences.map((said) => [said.id, said.duration])).toEqual([["1-1", 3], ["1-2", 2.5]]);
  });

  it("keeps every sentence still to be heard, however far ahead the voice is, and only the last few that are over", () => {
    const store = new VoiceSnapshotStore();

    // A long answer synthesized at once: nine two-second sentences queued while the first is still playing.
    for (let index = 0; index < 9; index += 1) {
      store.say(sentence(`1-${index}`, index * 2, 2), 0.5);
    }

    expect(store.current.sentences).toHaveLength(9);

    // The next turn's first sentence comes when all of them were said: the last three stay.
    store.say(sentence("2-1", 20, 2), 19);
    expect(store.current.sentences.map((said) => said.id)).toEqual(["1-6", "1-7", "1-8", "2-1"]);
  });

  it("keeps only the words that had begun to sound when Droppy is cut off", () => {
    const store = new VoiceSnapshotStore();

    const timed = (id: string, startsAt: number, words: readonly string[]): SpokenSentence => ({
      id,
      source: "say-1",
      emotion: "neutral",
      text: words.join(" "),
      startsAt,
      duration: words.length,
      words: words.map((text, index) => ({ text, start: index })),
    });

    store.say(timed("1-1", 0, ["One", "two", "three."]), 0);
    store.say(timed("1-2", 3, ["Four", "five."]), 0);
    store.say(timed("1-3", 5, ["Six."]), 0);
    store.cut(3.5);

    expect(store.current.sentences.map((said) => said.text)).toEqual(["One two three.", "Four"]);
  });
});
