/** `speech:model-load`, from its start to ready or failed. */
export interface SpeechModelLoad
{
  readonly id: string;
  readonly title: string;
  readonly kind: "voice" | "recognizer";
  readonly state: "loading" | "ready" | "failed";
  /** 0..1, when its engine tells it. */
  readonly share: number | null;
  /** The engine's step (`weights`, `warming`), or why it failed. */
  readonly step: string | null;
  readonly elapsedMs: number;
  /** How long the last load took. */
  readonly expectedMs: number | null;
}
