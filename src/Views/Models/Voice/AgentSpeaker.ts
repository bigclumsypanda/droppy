import { PRESENTATION_LIMITS } from "@/Application/Agents/Config/PresentationToolConfig";
import type { DroppyAgentEvent } from "@/Application/Agents/Types/DroppyAgentEvent";
import type { SayEmotion } from "@/Application/Agents/Types/SayEmotion";
import { PartialToolText } from "@/Application/Speech/Models/PartialToolText";
import { SayScript } from "@/Application/Speech/Models/SayScript";
import { SentenceStream } from "@/Application/Speech/Models/SentenceStream";
import { SpokenLanguageRuns } from "@/Application/Speech/Models/SpokenLanguageRuns";
import { SpokenSounds } from "@/Application/Speech/Models/SpokenSounds";
import { SpokenText } from "@/Application/Speech/Models/SpokenText";
import type { SpeechPlayback } from "@/Views/Lib/Audio/SpeechPlayback";

import { VOICE_CONFIG } from "./Config/VoiceConfig";
import type { AgentSpeakerVoices } from "./Interfaces/AgentSpeakerVoices";
import type { SpokenSentence } from "./Interfaces/SpokenSentence";
import { SayCallIds } from "./SayCallIds";
import { SentenceVoicing } from "./SentenceVoicing";
import { SpeechPauses } from "./SpeechPauses";

/**
 * A `say` is spoken to its last word as soon as the model moves on to its next call: waiting for the call to run would
 * hold its last sentence back until everything after it was generated.
 *
 * Cut off (`interrupt`), nothing more of the turn is said: a `say` still streaming would otherwise be spoken again
 * from its first word.
 */
export class AgentSpeaker
{
  private readonly playback: SpeechPlayback;
  private readonly voices: AgentSpeakerVoices;
  private readonly onSentence: (sentence: SpokenSentence) => void;
  /** By line (`<call id>#<line id>`). */
  private readonly streams = new Map<string, { readonly stream: SentenceStream; readonly line: string; readonly source: string; emotion: SayEmotion; language?: string | undefined }>();
  private readonly pauses = new SpeechPauses();
  private readonly ids = new SayCallIds();
  /** Per `say` call: how much was asked to be spoken; past `PRESENTATION_LIMITS.sayChars` nothing is. */
  private readonly spoken = new Map<string, number>();
  /** Characters a second, from each voice's last whole sentence. */
  private readonly rates = new Map<string, number>();
  private queue: Promise<void> = Promise.resolve();
  private generation = 0;
  private sentences = 0;
  private pending = 0;
  private silenced = false;

  constructor(playback: SpeechPlayback, voices: AgentSpeakerVoices, onSentence: (sentence: SpokenSentence) => void)
  {
    this.playback = playback;
    this.voices = voices;
    this.onSentence = onSentence;
  }

  get spoke(): boolean
  {
    return this.sentences > 0;
  }

  get busy(): boolean
  {
    return this.pending > 0;
  }

  handle(event: DroppyAgentEvent): void
  {
    if (this.silenced || (event.type !== "tool-call-delta" && event.type !== "tool-requested")) {
      return;
    }

    const runs = event.type === "tool-requested";
    const whole = runs || event.complete === true;
    // Only `say` is spoken: plain text a model writes stays in the chat.
    const call = event.toolName === "say" ? this.ids.of(event.toolCallId, { complete: whole, runs }) : event.toolCallId;

    this.finishOthers(call);

    if (event.toolName === "say") {
      const lines = SayScript.read(PartialToolText.args(event.input));

      lines.forEach((line, index) => this.feed(`${call}#${line.id}`, line.text, { source: call, emotion: line.emotion, language: line.language, final: whole || index < lines.length - 1 }));
    }
  }

  finish(): void
  {
    for (const line of this.streams.values()) {
      line.stream.flush().forEach((sentence) => this.say(sentence, line));
    }

    this.streams.clear();
  }

  speakText(text: string, voiced: { readonly emotion: SayEmotion; readonly language?: string | undefined } = { emotion: "neutral" }): void
  {
    const stream = new SentenceStream();

    [...stream.push(text), ...stream.flush()].forEach((sentence) => this.say(sentence, { line: "replay", source: "replay", emotion: voiced.emotion, language: voiced.language }));
  }

  drained(): Promise<void>
  {
    return this.queue;
  }

  reset(): void
  {
    this.clear();
    this.silenced = false;
  }

  stop(): void
  {
    this.generation += 1;
    this.pending = 0;
    // What is said next waits until the voice was told to stop: told later, it would cut the new sentence instead.
    this.queue = this.voices.stop().catch(() => undefined);
    this.playback.stop();
    this.clear();
  }

  interrupt(): void
  {
    this.stop();
    this.silenced = true;
  }

  private clear(): void
  {
    this.streams.clear();
    this.ids.clear();
    this.sentences = 0;
    this.pauses.reset();
    this.spoken.clear();
  }

  /** Every `say` before `current` is whole, so what is left of it is spoken now, not when the turn ends. */
  private finishOthers(current: string): void
  {
    for (const line of this.streams.values()) {
      if (line.source !== current) {
        line.stream.flush().forEach((sentence) => this.say(sentence, line));
      }
    }
  }

  private feed(key: string, text: string, voiced: { readonly source: string; readonly emotion: SayEmotion; readonly language?: string | undefined; readonly final: boolean }): void
  {
    let line = this.streams.get(key);

    if (line === undefined) {
      line = { stream: new SentenceStream(), line: key, source: voiced.source, emotion: voiced.emotion, language: voiced.language };
      this.streams.set(key, line);
    }

    // A feeling named after the words (the call's plain `text` with its `emotion`) colors what is still to be said.
    line.emotion = voiced.emotion;
    const said = { ...voiced, line: key };

    line.stream.push(text).forEach((sentence) => this.say(sentence, said));

    if (voiced.final) {
      line.stream.flush().forEach((sentence) => this.say(sentence, said));
    }
  }

  private say(raw: string, voiced: { readonly line: string; readonly source: string; readonly emotion: SayEmotion; readonly language?: string | undefined }): void
  {
    const { source, emotion, language } = voiced;
    const heard = SpokenSounds.heard(SpokenText.clean(raw));
    const text = SpokenSounds.hidden(heard);

    if (heard.length === 0) {
      return;
    }

    // A say is heard up to its limit, to the end of the last sentence within it (a replay is heard whole).
    const before = this.spoken.get(source) ?? 0;

    if (source !== "replay" && before > 0 && before + text.length > PRESENTATION_LIMITS.sayChars) {
      return;
    }

    this.spoken.set(source, before + text.length);

    // Asked for in the order they will sound, so each pause knows the sentence before it.
    const pause = this.pauses.before(voiced.line, text);

    this.sentences += 1;
    this.pending += 1;
    const generation = this.generation;
    const id = `${generation}-${this.sentences}`;

    // Synthesis runs one sentence at a time, in order, so the queue keeps the order the model wrote.
    this.queue = this.queue.then(async () => {
      if (generation !== this.generation) {
        return;
      }

      await this.voice({ id, source, line: voiced.line, emotion, text }, generation, { heard, language, pause });

      // A stop meanwhile has already cleared the count.
      if (generation === this.generation) {
        this.pending -= 1;
      }
    });
  }

  private async voice(
    sentence: Pick<SpokenSentence, "id" | "source" | "line" | "emotion" | "text">,
    generation: number,
    spoken: { readonly heard: string; readonly language: string | undefined; readonly pause: number },
  ): Promise<void>
  {
    const { heard, language, pause } = spoken;
    const { text, emotion } = sentence;
    const voiceId = this.voices.voice();
    const current = (): boolean => generation === this.generation;

    const voicing = new SentenceVoicing(this.playback, {
      sentence,
      charsPerSecond: this.rates.get(voiceId) ?? VOICE_CONFIG.spokenCharsPerSecond,
      pauseSeconds: pause,
      onCaption: (caption) => current() && this.onSentence(caption),
    });

    try {
      // A line in a named language is read in it; otherwise a phrase in another script is read in its own language, the parts played as one sentence.
      const runs = language === undefined ? SpokenLanguageRuns.split(heard) : [{ text: heard, language }];

      for (const [index, run] of runs.entries()) {
        const last = index === runs.length - 1;

        if (!current()) {
          break;
        }

        await this.voices.speak(
          { voiceId, text: run.text, language: run.language, speed: this.voices.speed(), pitch: this.voices.pitch(), emotion },
          (part) => current() && voicing.takeRun(part, last),
        );
      }
    } catch (error) {
      console.warn("[droppy] the voice could not speak a sentence", error);
    }

    if (!current()) {
      return;
    }

    if (!voicing.sounded) {
      voicing.read();

      return;
    }

    // A voice's own pace is learned from a sentence of words alone that came in parts and was long enough to tell.
    const seconds = voicing.lengthInParts;

    if (seconds !== null && seconds >= VOICE_CONFIG.rateSampleSeconds && heard === text) {
      this.rates.set(voiceId, text.length / seconds);
    }
  }
}
