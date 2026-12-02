import { describe, expect, it } from "vitest";

import { OBSERVER_CONFIG } from "@/Application/Agents/Config/ObserverConfig";
import { ObserverSound } from "@/Application/Agents/Models/ObserverSound";
import type { ComputerSoundPort } from "@/Application/Ports/Interfaces/ComputerSoundPort";
import type { ComputerSoundEvent } from "@/Application/Speech/Interfaces/ComputerSoundEvent";

async function hearing(ownVoiceExcluded: boolean)
{
  let clock = 0;
  let droppySpeaking = false;
  let hear: (event: ComputerSoundEvent) => void = () => undefined;

  const port: ComputerSoundPort = {
    startComputerSound: (_request, onEvent) => {
      hear = onEvent;

      return Promise.resolve({ session: 41, ownVoiceExcluded });
    },
    cutComputerSound: () => Promise.resolve(""),
    stopComputerSound: () => Promise.resolve(),
  };

  const sound = await ObserverSound.start({ port, recognizer: { id: "parakeet-v3", language: "auto" }, droppySpeaking: () => droppySpeaking, now: () => clock });

  return {
    sound,
    at: (ms: number) => {
      clock = ms;
    },
    droppy: (speaking: boolean) => {
      droppySpeaking = speaking;
    },
    event: (finals: readonly string[], speaking: boolean) => hear({ finals: [...finals], speaking, ended: null }),
  };
}

describe("ObserverSound", () => {
  it("drops a phrase that began while Droppy spoke, though it is recognized well after Droppy stopped", async () => {
    const ear = await hearing(false);

    ear.droppy(true);
    ear.event([], true);
    ear.at(2000);
    ear.droppy(false);
    // Recognized after the pause that ends it: long past the moment after Droppy spoke.
    ear.at(4500);
    ear.event(["I keep listening."], false);
    ear.at(9000);
    ear.event([], true);
    ear.at(11_000);
    ear.event(["The train leaves from platform seven."], false);
    ear.at(20_000);

    expect(await ear.sound.due()).toEqual({ text: "The train leaves from platform seven.", seconds: 20 });
  });

  it("keeps everything where the system leaves Droppy's voice out", async () => {
    const ear = await hearing(true);

    ear.droppy(true);
    ear.event([], true);
    ear.at(3000);
    ear.event(["A song plays."], false);
    ear.at(OBSERVER_CONFIG.soundEveryMs);

    expect(await ear.sound.due()).toEqual({ text: "A song plays.", seconds: OBSERVER_CONFIG.soundEveryMs / 1000 });
  });
});
