import { describe, expect, it } from "vitest";

import { AudioDeviceName } from "@/Views/Models/Voice/AudioDeviceName";

describe("AudioDeviceName", () => {
  it("drops the USB ids, the instance number and a kind the device's name already says", () => {
    expect(AudioDeviceName.short("Microphone (2- fifine Microphone) (3142:a008)")).toBe("fifine Microphone");
  });

  it("keeps the kind when the device's own name does not say it", () => {
    expect(AudioDeviceName.short("Speakers (Realtek(R) Audio)")).toBe("Speakers (Realtek(R) Audio)");
    expect(AudioDeviceName.short("Headphones (3- USB Audio Device) (0d8c:0014)")).toBe("Headphones (USB Audio Device)");
  });

  it("leaves a plain name, and any script, as it is", () => {
    expect(AudioDeviceName.short("MacBook Pro Microphone")).toBe("MacBook Pro Microphone");
    expect(AudioDeviceName.short("Микрофон (Realtek High Definition Audio)")).toBe("Микрофон (Realtek High Definition Audio)");
  });
});
