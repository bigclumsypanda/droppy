import { describe, expect, it } from "vitest";

import { SpokenSounds } from "@/Application/Speech/Models/SpokenSounds";

describe("SpokenSounds", () => {
  it("keeps the sounds a voice makes and drops the ones it would read out", () => {
    expect(SpokenSounds.heard("That is funny [laughter] indeed. [laughs] [sigh] Okay.")).toBe("That is funny [laughter] indeed. [sigh] Okay.");
  });

  it("shows the words without any sound", () => {
    expect(SpokenSounds.hidden("[surprise-oh] Ты уже закончил? [laughter]")).toBe("Ты уже закончил?");
    expect(SpokenSounds.hidden("[sigh]")).toBe("");
  });

  it("leaves brackets that are not sounds", () => {
    expect(SpokenSounds.hidden("See [1] and [Note].")).toBe("See [1] and [Note].");
  });
});
