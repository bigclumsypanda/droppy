import { afterEach, describe, expect, it, vi } from "vitest";

import { SPEECH_PLAYBACK } from "@/Views/Lib/Audio/Config/SpeechPlaybackConfig";
import { SpeechPlayback } from "@/Views/Lib/Audio/SpeechPlayback";

class FakeContext
{
  currentTime = 0;
  readonly sampleRate = 1000;
  readonly baseLatency = 0;
  readonly outputLatency = 0;
  state: AudioContextState = "running";
  readonly destination = {};
  resumed = 0;

  resume(): Promise<void>
  {
    this.resumed += 1;
    this.state = "running";

    return Promise.resolve();
  }

  addEventListener(): void
  {
    // The fake's state changes only by hand.
  }

  createBuffer(_channels: number, length: number, sampleRate: number): { duration: number; copyToChannel: () => void; getChannelData: () => Float32Array }
  {
    return { duration: length / sampleRate, copyToChannel: () => undefined, getChannelData: () => new Float32Array(length) };
  }

  createBufferSource(): { buffer: unknown; connect: () => void; start: () => void; stop: () => void; addEventListener: () => void }
  {
    return { buffer: null, connect: () => undefined, start: () => undefined, stop: () => undefined, addEventListener: () => undefined };
  }

  createAnalyser(): { fftSize: number; connect: () => void }
  {
    return { fftSize: 0, connect: () => undefined };
  }

  createGain(): { gain: { value: number }; connect: () => void }
  {
    return { gain: { value: 1 }, connect: () => undefined };
  }
}

const seconds = (value: number): Float32Array => new Float32Array(Math.round(value * 1000));

describe("SpeechPlayback", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("starts a context the engine made suspended (WebKit) as soon as speech is queued, and leaves a running one be", () => {
    const context = new FakeContext();
    context.state = "suspended";

    vi.stubGlobal("AudioContext", function AudioContextStub() {
      return context;
    });

    const playback = new SpeechPlayback();

    playback.enqueue(seconds(0.5), 1000);
    expect(context.resumed).toBe(1);

    playback.enqueue(seconds(0.5), 1000);
    expect(context.resumed).toBe(1);
  });

  it("waits the pause asked for between sentences, and only a breath while speech is far behind", () => {
    const context = new FakeContext();

    vi.stubGlobal("AudioContext", function AudioContextStub() {
      return context;
    });

    const playback = new SpeechPlayback();

    const first = playback.enqueue(seconds(0.5), 1000);
    const second = playback.enqueue(seconds(0.5), 1000, false, 0.5);

    // Half a second of speech is not behind: the pause is as asked.
    expect(second.startsAt).toBeCloseTo(first.startsAt + 0.5 + 0.5);

    // Three seconds queued and not yet heard: the asked-for pause shrinks to a breath so speech catches up.
    const long = playback.enqueue(seconds(3), 1000, false, 0.5);
    const after = playback.enqueue(seconds(0.5), 1000, false, 0.5);

    expect(after.startsAt).toBeCloseTo(long.startsAt + 3 + SPEECH_PLAYBACK.gapSeconds);
  });
});
