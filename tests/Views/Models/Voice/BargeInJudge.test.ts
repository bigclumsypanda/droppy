import { describe, expect, it } from "vitest";

import { ConversationNotes } from "@/Application/Agents/Models/ConversationNotes";
import { BargeInJudge } from "@/Views/Models/Voice/BargeInJudge";
import type { SpokenSentence } from "@/Views/Models/Voice/Interfaces/SpokenSentence";
import { SpokenLog } from "@/Views/Models/Voice/SpokenLog";

const SPOKEN = "The solar system is made of eight planets. Closest to the Sun is Mercury.";

function sentence(id: string, startsAt: number, words: readonly string[]): SpokenSentence
{
  return { id, source: "say", emotion: "neutral", text: words.join(" "), startsAt, duration: words.length, words: words.map((text, index) => ({ text: `${text} `, start: index })) };
}

describe("BargeInJudge", () => {
  it("cuts Droppy off once the user has said two words of their own", () => {
    expect(BargeInJudge.judge("uh", SPOKEN)).toBe("wait");
    expect(BargeInJudge.judge("mhm", SPOKEN)).toBe("wait");
    expect(BargeInJudge.judge("but why", SPOKEN)).toBe("interrupt");
    expect(BargeInJudge.judge("", SPOKEN)).toBe("wait");
  });

  it("takes words Droppy is saying itself for its own voice coming back", () => {
    expect(BargeInJudge.judge("system is made of eight", SPOKEN)).toBe("echo");
    expect(BargeInJudge.judge("Mercury.", SPOKEN)).toBe("echo");
    // Mostly the user's own words: they are cutting in, even if one word is also Droppy's.
    expect(BargeInJudge.judge("hold on what exactly are planets", SPOKEN)).toBe("interrupt");
  });
});

describe("SpokenLog", () => {
  it("knows what the turn says and how much of it had begun to sound", () => {
    const log = new SpokenLog();

    log.add(sentence("1", 10, ["One", "two", "three."]));
    log.add(sentence("2", 14, ["Four", "five."]));

    expect(log.text()).toBe("One two three. Four five.");
    expect(log.heard(9)).toBe("");
    expect(log.heard(11.5)).toBe("One two");
    expect(log.heard(14)).toBe("One two three. Four");

    // A sentence timed again takes its own place; a new turn starts empty.
    log.add(sentence("2", 13, ["Four", "five."]));

    expect(log.heard(14)).toBe("One two three. Four five.");

    // The sentence sounding now, a moment after its end too, and none in silence.
    expect(log.sounding(9)).toBeNull();
    expect(log.sounding(11)?.id).toBe("1");
    expect(log.sounding(15.5)?.id).toBe("2");
    expect(log.sounding(18)).toBeNull();

    log.begin();

    expect(log.text()).toBe("");
  });
});

describe("ConversationNotes", () => {
  it("tells the next turn what is on the whiteboard, and an interruption once", () => {
    const notes = new ConversationNotes();

    notes.setWhiteboard(["Whiteboard now: empty."]);
    notes.interruptedAfter("  One  two ");

    expect(notes.take()).toEqual([
      "Whiteboard now: empty.",
      'The user interrupted your last answer while you were speaking; they heard only: "One two". Do not repeat what they heard; answer what they say now.',
    ]);

    expect(notes.take()).toEqual(["Whiteboard now: empty."]);

    notes.interruptedAfter("");

    expect(notes.take()[1]).toContain("they heard none of it");

    notes.interruptedAfter("One");
    notes.reset();

    expect(notes.take()).toEqual([]);
  });
});
