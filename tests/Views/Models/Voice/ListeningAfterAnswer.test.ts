import { describe, expect, it } from "vitest";

import { ListeningAfterAnswer } from "@/Views/Models/Voice/ListeningAfterAnswer";

const quiet = { finals: [], partial: "", speaking: false };
const state = { answered: true, handsFree: false, cutIn: false, typing: false };
const open = { open: true, heldShut: false };
const shut = { open: false, heldShut: false };
const voiced = { answeringVoice: true };
const said = { heard: quiet, sentences: ["Done."] };

describe("ListeningAfterAnswer", () => {
  it("closes the microphone after the answer without hands-free, and keeps it with hands-free", () => {
    expect(ListeningAfterAnswer.next(state, open, voiced, said)).toBe("close");
    expect(ListeningAfterAnswer.next({ ...state, handsFree: true }, open, voiced, said)).toBe("stay");
  });

  it("keeps it while the user already says something new, and until the answer is said", () => {
    expect(ListeningAfterAnswer.next(state, open, voiced, { ...said, heard: { finals: ["and also"], partial: "", speaking: false } })).toBe("stay");
    expect(ListeningAfterAnswer.next({ ...state, cutIn: true }, open, voiced, said)).toBe("stay");
    expect(ListeningAfterAnswer.next({ ...state, answered: false }, open, voiced, said)).toBe("stay");
  });

  it("opens it again with hands-free only after an answer to something said, not shut on purpose or while writing", () => {
    const handsFree = { ...state, handsFree: true };

    expect(ListeningAfterAnswer.next(handsFree, shut, voiced, said)).toBe("open");
    expect(ListeningAfterAnswer.next(state, shut, voiced, said)).toBe("stay");
    expect(ListeningAfterAnswer.next(handsFree, shut, { answeringVoice: false }, said)).toBe("stay");
    expect(ListeningAfterAnswer.next(handsFree, { open: false, heldShut: true }, voiced, said)).toBe("stay");
    expect(ListeningAfterAnswer.next({ ...handsFree, typing: true }, shut, voiced, said)).toBe("stay");
    expect(ListeningAfterAnswer.next(handsFree, shut, voiced, { ...said, sentences: [] })).toBe("stay");
  });
});
