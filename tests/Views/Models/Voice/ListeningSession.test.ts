import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { SpeechPort } from "@/Application/Ports/Interfaces/SpeechPort";
import type { MicrophoneStream } from "@/Views/Lib/Audio/MicrophoneStream";
import type { HeardSpeech } from "@/Views/Models/Voice/Interfaces/HeardSpeech";
import type { Utterance } from "@/Views/Models/Voice/Interfaces/Utterance";
import { ListeningSession } from "@/Views/Models/Voice/ListeningSession";

interface Update
{
  readonly finals: readonly string[];
  readonly partial: string | null;
  readonly speaking: boolean;
}

/** A session over a fake recognizer: each `hear` feeds one chunk and answers with `update`. */
async function listening(): Promise<{
  readonly session: ListeningSession;
  readonly shown: HeardSpeech[];
  readonly utterances: Utterance[];
  readonly hear: (update: Update) => Promise<void>;
}>
{
  const answers: Update[] = [];
  let feed: (chunk: Float32Array) => void = () => undefined;

  const speech = {
    startListening: () => Promise.resolve(1),
    feedListening: () => Promise.resolve(answers.shift() ?? { finals: [], partial: null, speaking: false }),
    stopListening: () => Promise.resolve([]),
  } as unknown as SpeechPort;

  const microphone = {
    open: (onChunk: (chunk: Float32Array) => void) => {
      feed = onChunk;

      return Promise.resolve();
    },
    close: () => undefined,
    level: () => 0.5,
  } as unknown as MicrophoneStream;

  const session = new ListeningSession(speech, microphone);
  const shown: HeardSpeech[] = [];
  const utterances: Utterance[] = [];

  await session.start({ recognizerId: "whisper", language: "ru" }, (heard) => shown.push(heard), (utterance) => utterances.push(utterance));

  const hear = async (update: Update): Promise<void> => {
    answers.push(update);
    feed(new Float32Array(1600));
    await vi.advanceTimersByTimeAsync(0);
  };

  return { session, shown, utterances, hear };
}

describe("ListeningSession", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("hands a phrase over a moment after the user stops talking", async () => {
    const { shown, utterances, hear } = await listening();

    await hear({ finals: [], partial: "Hello", speaking: true });
    await hear({ finals: ["Hello, how are you?"], partial: null, speaking: false });

    expect(shown.at(-1)).toMatchObject({ finals: ["Hello, how are you?"], partial: "" });
    expect(utterances).toEqual([]);

    await vi.advanceTimersByTimeAsync(1200);

    expect(utterances.map((utterance) => utterance.text)).toEqual(["Hello, how are you?"]);
    expect(utterances[0]?.audio.length).toBe(3200);
  });

  it("counts the end-of-turn silence from the last time the voice was heard, not from when its words were recognized", async () => {
    const { utterances, hear } = await listening();

    await hear({ finals: [], partial: "Hello", speaking: true });
    // Recognizing the phrase took most of the silence: only what is left of it is waited for.
    await vi.advanceTimersByTimeAsync(800);
    await hear({ finals: ["Hello."], partial: null, speaking: false });
    await vi.advanceTimersByTimeAsync(350);

    expect(utterances.map((utterance) => utterance.text)).toEqual(["Hello."]);
  });

  it("while guarded shows nothing and forgets its own echo and a murmur that ended", async () => {
    const { session, shown, utterances, hear } = await listening();
    const weighed: string[] = [];

    session.setCandidate((heard) => {
      weighed.push([...heard.finals, heard.partial].join(" ").trim());

      return !weighed.at(-1)!.startsWith("echo");
    });

    session.setMode("guarded");

    await hear({ finals: [], partial: "echo of words", speaking: true });
    await hear({ finals: [], partial: "mhm", speaking: true });
    await hear({ finals: ["mhm"], partial: null, speaking: false });
    await vi.advanceTimersByTimeAsync(1200);

    expect(weighed).toEqual(["echo of words", "mhm", "mhm"]);
    expect(shown).toEqual([]);
    expect(utterances).toEqual([]);

    // Nothing of it is left once the floor is the user's again.
    session.setMode("open");
    await hear({ finals: ["Now a question"], partial: null, speaking: false });
    await vi.advanceTimersByTimeAsync(1200);

    expect(utterances.map((utterance) => utterance.text)).toEqual(["Now a question"]);
  });

  it("keeps what the user cut in with as the start of their utterance", async () => {
    const { session, shown, utterances, hear } = await listening();

    session.setCandidate((heard) => {
      if (heard.partial === "wait but") {
        session.setMode("open");
      }

      return true;
    });

    session.setMode("guarded");

    await hear({ finals: [], partial: "wait", speaking: true });

    expect(shown).toEqual([]);

    await hear({ finals: [], partial: "wait but", speaking: true });

    expect(shown.at(-1)).toMatchObject({ partial: "wait but" });

    await hear({ finals: ["Wait, but why?"], partial: null, speaking: false });
    await vi.advanceTimersByTimeAsync(1200);

    expect(utterances.map((utterance) => utterance.text)).toEqual(["Wait, but why?"]);
    expect(utterances[0]?.audio.length).toBe(4800);
  });

  it("muted hears nothing, and a discarded stop hands nothing over", async () => {
    const { session, utterances, hear } = await listening();

    session.setMode("muted");
    await hear({ finals: ["Not heard"], partial: null, speaking: false });
    await vi.advanceTimersByTimeAsync(1200);

    expect(session.level()).toBe(0);
    expect(utterances).toEqual([]);

    session.setMode("open");
    await hear({ finals: ["Forget it"], partial: null, speaking: false });
    await session.stop(true);
    await vi.advanceTimersByTimeAsync(1200);

    expect(utterances).toEqual([]);
  });
});
