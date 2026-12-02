import { DEFAULT_SPEECH_PREFERENCE } from "@/Application/Preferences/Config/SpeechPreferenceConfig";
import type { PreferencesService } from "@/Application/Preferences/Interfaces/PreferencesService";
import type { SpeechPreference } from "@/Application/Preferences/Interfaces/SpeechPreference";

/** The voice reads `current` when it needs it, so a change applies to the next sentence. */
export class SpeechSettingsStore
{
  private value: SpeechPreference = DEFAULT_SPEECH_PREFERENCE;
  private readonly preferences: PreferencesService | null;
  private readonly listeners = new Set<() => void>();
  private read = false;

  constructor(preferences: PreferencesService | null)
  {
    this.preferences = preferences;
  }

  get current(): SpeechPreference
  {
    return this.value;
  }

  /** Until then `current` is the default. */
  get loaded(): boolean
  {
    return this.read;
  }

  async load(): Promise<void>
  {
    const stored = this.preferences === null ? DEFAULT_SPEECH_PREFERENCE : await this.preferences.getSpeech().catch(() => DEFAULT_SPEECH_PREFERENCE);
    this.read = true;
    this.set(stored);
  }

  async update(patch: Partial<SpeechPreference>): Promise<void>
  {
    this.set({ ...this.value, ...patch });
    await this.preferences?.setSpeech(this.value);
  }

  subscribe(listener: () => void): () => void
  {
    this.listeners.add(listener);

    return () => this.listeners.delete(listener);
  }

  private set(value: SpeechPreference): void
  {
    this.value = value;

    for (const listener of [...this.listeners]) {
      listener();
    }
  }
}
