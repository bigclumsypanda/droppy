import { describe, expect, it } from "vitest";

import type { DroppyAgentEvent } from "@/Application/Agents/Types/DroppyAgentEvent";
import type { SpeakRequest } from "@/Application/Speech/Interfaces/SpeakRequest";
import type { SpokenPart } from "@/Application/Speech/Interfaces/SpokenPart";
import type { SpeechPlayback } from "@/Views/Lib/Audio/SpeechPlayback";
import { AgentSpeaker } from "@/Views/Models/Voice/AgentSpeaker";
import type { SpokenSentence } from "@/Views/Models/Voice/Interfaces/SpokenSentence";

function call(type: "tool-call-delta" | "tool-requested", toolCallId: string, toolName: string, input: Record<string, unknown>): DroppyAgentEvent
{
  return { type, toolCallId, toolName, stepNumber: 1, input: JSON.stringify(input) } as DroppyAgentEvent;
}

/** One second of audio as one whole part: a voice that synthesizes a sentence at once. */
const WHOLE: readonly SpokenPart[] = [{ samples: new Float32Array(16_000), sampleRate: 16_000, last: true }];

function speaker(
  parts: readonly SpokenPart[] = WHOLE,
  clock: { now: number } = { now: 0 },
  delivered: (queued: number) => void = () => undefined,
): { readonly speaker: AgentSpeaker; readonly said: SpokenSentence[]; readonly requests: SpeakRequest[]; readonly joins: boolean[]; readonly stops: number[] }
{
  const said: SpokenSentence[] = [];
  const requests: SpeakRequest[] = [];
  const joins: boolean[] = [];
  const stops: number[] = [];
  let tail = 0;

  const playback = {
    now: () => clock.now,
    stop: () => undefined,
    enqueue: (samples: Float32Array, sampleRate: number, joined = false) => {
      const startsAt = tail;
      tail += samples.length / sampleRate;
      joins.push(joined);

      return { startsAt, duration: samples.length / sampleRate };
    },
  } as unknown as SpeechPlayback;

  const voices = {
    speak: (request: SpeakRequest, onPart: (part: SpokenPart) => void) => {
      requests.push(request);

      for (const part of parts) {
        onPart(part);
        delivered(joins.length);
      }

      return Promise.resolve();
    },
    stop: () => {
      stops.push(requests.length);

      return Promise.resolve();
    },
    voice: () => "supertonic-3:0",
    speed: () => 1,
    pitch: () => 1,
  };

  return { speaker: new AgentSpeaker(playback, voices, (sentence) => said.push(sentence)), said, requests, joins, stops };
}

describe("AgentSpeaker", () => {
  it("speaks a say to its last word as soon as the model has written it", async () => {
    const { speaker: voice, said } = speaker();

    voice.handle(call("tool-call-delta", "say-9", "say", { text: "Now I'll open the menu." }));
    await voice.drained();
    expect(said).toEqual([]);

    voice.handle({ ...call("tool-call-delta", "say-9", "say", { text: "Now I'll open the menu." }), complete: true } as DroppyAgentEvent);
    await voice.drained();
    expect(said.map((sentence) => sentence.text)).toEqual(["Now I'll open the menu."]);
  });

  it("makes the sounds in a say and captions only its words", async () => {
    const { speaker: voice, said, requests } = speaker();

    voice.handle(call("tool-requested", "say-sound", "say", { lines: [{ happy: "Ой, как смешно! [laughter] Не ожидал." }] }));
    await voice.drained();

    expect(requests.map((request) => request.text)).toEqual(["Ой, как смешно!", "[laughter] Не ожидал."]);
    expect(said.map((sentence) => sentence.text)).toEqual(["Ой, как смешно!", "Не ожидал."]);
  });

  it("makes a sound that ends a line, with nothing to caption", async () => {
    const { speaker: voice, said, requests } = speaker();

    voice.handle(call("tool-requested", "say-sound-end", "say", { lines: [{ laughing: "That is funny! [laughter]" }, { neutral: "[laughs]" }] }));
    await voice.drained();

    expect(requests.map((request) => request.text)).toEqual(["That is funny!", "[laughter]"]);
    expect(said.map((sentence) => sentence.text)).toEqual(["That is funny!", ""]);
  });

  it("hears a call streamed before its id came only once", async () => {
    const { speaker: voice, said } = speaker();

    voice.handle(call("tool-call-delta", "", "say", { text: "The first sentence is ready. The second" }));
    voice.handle(call("tool-call-delta", "say-8", "say", { text: "The first sentence is ready. The second too." }));
    voice.handle(call("tool-requested", "say-8", "say", { text: "The first sentence is ready. The second too." }));
    voice.finish();
    await voice.drained();

    expect(said.map((sentence) => sentence.text)).toEqual(["The first sentence is ready.", "The second too."]);
  });

  it("hears calls of a provider that sends no ids, each once", async () => {
    const { speaker: voice, said } = speaker();
    const first = { text: "A first line without a name." };
    const second = { text: "A second line without a name." };

    voice.handle(call("tool-call-delta", "", "say", first));
    voice.handle({ ...call("tool-call-delta", "", "say", first), complete: true } as DroppyAgentEvent);
    voice.handle({ ...call("tool-call-delta", "", "say", second), complete: true } as DroppyAgentEvent);
    voice.handle(call("tool-requested", "", "say", first));
    voice.handle(call("tool-requested", "", "say", second));
    voice.finish();
    await voice.drained();

    expect(said.map((sentence) => sentence.text)).toEqual(["A first line without a name.", "A second line without a name."]);
  });

  it("speaks a say to its last word as soon as the model moves on to its next call", async () => {
    const { speaker: voice, said } = speaker();

    voice.handle(call("tool-call-delta", "say-1", "say", { text: "Here is the sunset diagram." }));
    await voice.drained();
    // The only sentence has no word after it yet: it may still grow.
    expect(said).toEqual([]);

    voice.handle(call("tool-call-delta", "draw-1", "show_svg", { svg: "<svg" }));
    await voice.drained();
    expect(said.map((sentence) => [sentence.source, sentence.text])).toEqual([["say-1", "Here is the sunset diagram."]]);

    // Running the call later says nothing twice.
    voice.handle(call("tool-requested", "say-1", "say", { text: "Here is the sunset diagram." }));
    voice.finish();
    await voice.drained();
    expect(said).toHaveLength(1);
  });

  it("speaks whole sentences while a say is still being written, each in its language and the chosen voice", async () => {
    const { speaker: voice, said, requests } = speaker();

    voice.handle(call("tool-call-delta", "say-1", "say", { text: "Закат красный из-за рассеяния. This is called Rayleigh scattering. А тепе" }));
    await voice.drained();

    expect(said.map((sentence) => sentence.text)).toEqual(["Закат красный из-за рассеяния.", "This is called Rayleigh scattering."]);
    expect(requests.map((request) => [request.voiceId, request.language])).toEqual([["supertonic-3:0", "ru"], ["supertonic-3:0", "en"]]);
    expect(said[1]?.startsAt).toBe(1);
  });

  it("is heard from the first part of a sentence generated in parts, its caption set right by the last", async () => {
    const half = { samples: new Float32Array(8000), sampleRate: 16_000, last: false };
    const { speaker: voice, said, joins } = speaker([half, half, half, { samples: new Float32Array(0), sampleRate: 0, last: true }]);

    voice.handle(call("tool-requested", "say-1", "say", { text: "Sunsets are red as the air scatters the light." }));
    await voice.drained();

    // The first part starts the sentence, the others follow it without a gap.
    expect(joins).toEqual([false, true, true]);
    // The caption comes with the first sound, paced by a guess (46 letters at 13 a second), and again only when its length is known.
    expect(said.map((sentence) => sentence.id)).toEqual(["0-1", "0-1"]);
    expect(said[0]?.duration).toBeCloseTo(46 / 13, 5);
    expect(said[0]?.startsAt).toBe(0);
    // The last part settles it: a second and a half of audio came.
    expect(said.at(-1)?.duration).toBe(1.5);
    expect(said.at(-1)?.words.at(-1)?.start).toBeLessThan(1.5);
  });

  it("starts a sentence generated in parts with a part in hand", async () => {
    const half = { samples: new Float32Array(8000), sampleRate: 16_000, last: false };
    const queued: number[] = [];
    const { speaker: voice } = speaker([half, half, half, { samples: new Float32Array(0), sampleRate: 0, last: true }], { now: 0 }, (count) => queued.push(count));

    voice.handle(call("tool-requested", "say-1", "say", { text: "Sunsets are red as the air scatters the light." }));
    await voice.drained();

    // Nothing plays on the first part; the second brings both, and all three have played by the end.
    expect(queued).toEqual([0, 2, 3, 3]);
  });

  it("plays a sentence that came as one part and the word that it is over", async () => {
    const half = { samples: new Float32Array(8000), sampleRate: 16_000, last: false };
    const queued: number[] = [];
    const { speaker: voice, said } = speaker([half, { samples: new Float32Array(0), sampleRate: 0, last: true }], { now: 0 }, (count) => queued.push(count));

    voice.handle(call("tool-requested", "say-1", "say", { text: "Yes, exactly so." }));
    await voice.drained();

    expect(queued).toEqual([0, 1]);
    expect(said.map((sentence) => sentence.duration)).toEqual([0.5]);
  });

  it("keeps the words already said where they are when a sentence turns out longer than its guess", async () => {
    const second = { samples: new Float32Array(16_000), sampleRate: 16_000, last: false };
    const clock = { now: 0 };
    const parts = [second, second, second, second, second, second, { samples: new Float32Array(0), sampleRate: 0, last: true }];
    const { speaker: voice, said } = speaker(parts, clock);

    // Guessed at 26 letters / 13 a second = 2 s; six seconds of audio come, and one second has played by then.
    clock.now = 1;
    voice.handle(call("tool-requested", "say-1", "say", { text: "One two three four, five!!" }));
    await voice.drained();

    const guessed = said[0]?.words ?? [];
    const settled = said.at(-1)?.words ?? [];
    const reached = guessed.filter((word) => word.start <= 1);

    expect(said[0]?.duration).toBe(2);
    expect(said.at(-1)?.duration).toBe(6);
    expect(reached.length).toBeGreaterThan(0);
    // No word that was lit goes dark, and the rest move later, never earlier.
    expect(settled.slice(0, reached.length)).toEqual(reached);
    settled.forEach((word, index) => expect(word.start).toBeGreaterThanOrEqual(guessed[index]?.start ?? 0));
    expect(settled.at(-1)?.start).toBeGreaterThan(2);
  });

  it("guesses a voice's next sentence by how fast it spoke the last one", async () => {
    const second = { samples: new Float32Array(16_000), sampleRate: 16_000, last: false };
    const { speaker: voice, said } = speaker([second, second, second, second, { samples: new Float32Array(0), sampleRate: 0, last: true }]);

    // 26 letters took four seconds: 6.5 letters a second, not the general 13.
    voice.handle(call("tool-requested", "say-1", "say", { text: "One two three four, five!!" }));
    await voice.drained();
    voice.handle(call("tool-requested", "say-2", "say", { text: "Six seven eight, and nine." }));
    await voice.drained();

    const second_sentence = said.filter((sentence) => sentence.id === "0-2");

    expect(second_sentence[0]?.duration).toBe(4);
  });

  it("says nothing new until the voice was told to stop", async () => {
    const { speaker: voice, requests, stops } = speaker();

    voice.handle(call("tool-requested", "say-1", "say", { text: "The first long phrase for a check." }));
    await voice.drained();
    voice.stop();
    voice.speakText("The second long phrase for a check.");
    await voice.drained();

    // The stop was sent after the first request and before the second.
    expect(stops).toEqual([1]);
    expect(requests).toHaveLength(2);
  });

  it("replays a line with its feeling, its language and its sounds", async () => {
    const { speaker: voice, requests, said } = speaker();

    voice.speakText("Да, юзаю [laughter] прямо в тексте.", { emotion: "annoyed", language: "ru" });
    await voice.drained();

    expect(requests.map((request) => [request.text, request.emotion, request.language])).toEqual([["Да, юзаю [laughter] прямо в тексте.", "annoyed", "ru"]]);
    expect(said.map((sentence) => [sentence.text, sentence.emotion])).toEqual([["Да, юзаю прямо в тексте.", "annoyed"]]);
  });

  it("leaves a caption paced for reading when no sound comes", async () => {
    const { speaker: voice, said } = speaker([{ samples: new Float32Array(0), sampleRate: 0, last: true }]);

    voice.handle(call("tool-requested", "say-1", "say", { text: "Thirty characters in this one!" }));
    await voice.drained();

    expect(said).toHaveLength(1);
    expect(said[0]?.duration).toBe(2);
  });

  it("is busy while a sentence is in synthesis, and not after a stop, which also stops the voice", async () => {
    const { speaker: voice, stops } = speaker();

    voice.handle(call("tool-requested", "say-1", "say", { text: "One long phrase for a check." }));
    expect(voice.busy).toBe(true);

    await voice.drained();
    expect(voice.busy).toBe(false);

    voice.handle(call("tool-requested", "say-2", "say", { text: "Yet another long phrase." }));
    voice.stop();
    expect(voice.busy).toBe(false);
    expect(stops).toHaveLength(1);
    await voice.drained();
  });

  it("says nothing more of a turn it was cut off in, however much of it is still written, and speaks the next turn", async () => {
    const { speaker: voice, requests } = speaker();

    voice.handle(call("tool-call-delta", "say-1", "say", { text: "The first long phrase. The second lo" }));
    await voice.drained();
    voice.interrupt();

    // The model goes on writing the same say, then another, and the turn ends: none of it is spoken.
    voice.handle(call("tool-call-delta", "say-1", "say", { text: "The first long phrase. The second long phrase. The third" }));
    voice.handle(call("tool-requested", "say-1", "say", { text: "The first long phrase. The second long phrase. The third long phrase." }));
    voice.handle(call("tool-requested", "say-2", "say", { text: "And one more long phrase." }));
    voice.finish();
    await voice.drained();

    expect(requests.map((request) => request.text)).toEqual(["The first long phrase."]);

    voice.reset();
    voice.handle(call("tool-requested", "say-3", "say", { text: "A new answer is heard again." }));
    await voice.drained();

    expect(requests.map((request) => request.text)).toEqual(["The first long phrase.", "A new answer is heard again."]);
  });

  it("says the lines of a say in order, each sentence with the feeling of its line", async () => {
    const { speaker: voice, said, requests } = speaker();

    // The call streams: the second line begins while the first is whole, the third comes with the finished call.
    voice.handle(call("tool-call-delta", "say-1", "say", { lines: [{ happy: "Glad to hear you today." }] }));
    voice.handle(call("tool-call-delta", "say-1", "say", { lines: [{ happy: "Glad to hear you today." }, { curious: "And what do you want" }] }));
    voice.handle(call("tool-requested", "say-1", "say", { lines: [{ happy: "Glad to hear you today." }, { curious: "And what do you want to learn?" }, { happy: "Hooray!" }] }));
    await voice.drained();

    expect(said.map((sentence) => [sentence.source, sentence.emotion, sentence.text])).toEqual([
      ["say-1", "happy", "Glad to hear you today."],
      ["say-1", "curious", "And what do you want to learn?"],
      ["say-1", "happy", "Hooray!"],
    ]);

    // The voice is told each line's feeling, so one that speaks with feeling can.
    expect(requests.map((request) => request.emotion)).toEqual(["happy", "curious", "happy"]);
  });

  it("still says a call that carries plain text, with the feeling it names or none", async () => {
    const { speaker: voice, said } = speaker();

    voice.handle(call("tool-requested", "say-1", "say", { text: "This is said without any feeling." }));
    voice.handle(call("tool-requested", "say-2", "say", { emotion: " Surprise ", text: "And this was unexpected for me." }));
    await voice.drained();

    expect(said.map((sentence) => [sentence.emotion, sentence.text])).toEqual([["neutral", "This is said without any feeling."], ["surprised", "And this was unexpected for me."]]);
  });

  it("never speaks what a model writes as plain text, only its say", async () => {
    const { speaker: voice, said } = speaker();
    const text = (stepNumber: number, delta: string) => ({ type: "text-delta", stepNumber, delta }) as DroppyAgentEvent;

    voice.handle(text(1, "Pressing the big blue button."));
    voice.handle(call("tool-requested", "say-1", "say", { text: "OK, pressing Play." }));
    voice.handle(call("tool-call-delta", "act-1", "screen_act", {}));
    voice.handle(text(2, "Cards are dealt."));
    voice.finish();
    await voice.drained();

    expect(said.map((sentence) => sentence.text)).toEqual(["OK, pressing Play."]);
  });

  it("speaks a say up to its limit, to the end of the last whole sentence within it", async () => {
    const { speaker: voice, requests } = speaker();
    // Twelve sentences of about a hundred characters: a wall of text.
    const sentence = "This is a rather long sentence that the model wrote, to tell everything at once, all in a row.";
    const text = Array.from({ length: 12 }, () => sentence).join(" ");

    voice.handle(call("tool-requested", "say-long", "say", { text }));
    voice.finish();
    await voice.drained();

    const heard = requests.map((request) => request.text).join(" ");

    expect(heard.length).toBeLessThanOrEqual(800);
    expect(heard.endsWith(".")).toBe(true);
    expect(requests.length).toBeGreaterThan(5);
  });
});
