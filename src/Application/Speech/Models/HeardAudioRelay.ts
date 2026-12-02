import { WavEncoder } from "./WavEncoder";

/**
 * Experiment ("Send my voice to the model"): the recording travels with the message it was transcribed into, added as
 * an `input_audio` part to the matching user message of an OpenAI-compatible request; everything else passes
 * untouched. Removing the experiment is removing this class and its two call sites.
 */
export class HeardAudioRelay
{
  /** llama.cpp garbles the end of a clip without it. */
  private static readonly TRAILING_SILENCE_SECONDS = 0.6;

  private static readonly NOTE = "(My voice recording is attached; the text above is a local transcript of it.)";

  private pending: { readonly text: string; readonly data: string } | null = null;

  /** For the next message the user sends, which reads `text`. */
  offer(text: string, samples: Float32Array, sampleRate: number): void
  {
    const trimmed = text.trim();
    this.pending = trimmed.length === 0 || samples.length === 0 ? null : { text: trimmed, data: WavEncoder.base64(samples, sampleRate, HeardAudioRelay.TRAILING_SILENCE_SECONDS) };
  }

  clear(): void
  {
    this.pending = null;
  }

  /** Undefined (keep the payload) when there is none. A turn's later requests carry the same message, so they get it too. */
  attach(payload: unknown): unknown
  {
    const pending = this.pending;

    if (pending === null || !HeardAudioRelay.isRecord(payload) || !Array.isArray(payload["messages"])) {
      return undefined;
    }

    const messages = payload["messages"] as unknown[];
    const index = HeardAudioRelay.lastUser(messages);
    const message = messages[index];

    if (!HeardAudioRelay.isRecord(message) || !HeardAudioRelay.text(message["content"]).includes(pending.text)) {
      return undefined;
    }

    const parts = typeof message["content"] === "string" ? [{ type: "text", text: message["content"] }] : [...(message["content"] as unknown[])];
    const audio = [{ type: "text", text: HeardAudioRelay.NOTE }, { type: "input_audio", input_audio: { data: pending.data, format: "wav" } }];
    const next = [...messages];
    next[index] = { ...message, content: [...parts, ...audio] };

    return { ...payload, messages: next };
  }

  private static lastUser(messages: readonly unknown[]): number
  {
    for (let index = messages.length - 1; index >= 0; index -= 1) {
      const message = messages[index];

      if (HeardAudioRelay.isRecord(message) && message["role"] === "user") {
        return index;
      }
    }

    return -1;
  }

  private static text(content: unknown): string
  {
    if (typeof content === "string") {
      return content;
    }

    if (!Array.isArray(content)) {
      return "";
    }

    return (content as unknown[]).map((part) => HeardAudioRelay.isRecord(part) && typeof part["text"] === "string" ? part["text"] : "").join("\n");
  }

  private static isRecord(value: unknown): value is Record<string, unknown>
  {
    return typeof value === "object" && value !== null && !Array.isArray(value);
  }
}
