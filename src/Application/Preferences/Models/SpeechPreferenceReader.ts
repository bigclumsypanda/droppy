import { BUILT_IN_COMPANION_PRESETS } from "../Config/CompanionPresetConfig";
import { OBSERVER_SECONDS } from "../Config/LauncherPreferenceConfig";
import { COMPANION_BUBBLES, DEFAULT_SPEECH_PREFERENCE, DETECT_LANGUAGE, DROPPY_SIZES, LISTEN_TIMEOUT_MINUTES, OPACITY_RANGE, PERSONA_LIMITS, SPEECH_SPEED } from "../Config/SpeechPreferenceConfig";
import { VOICE_EFFECT_STRENGTH, VOICE_EFFECTS } from "../Config/VoiceEffectConfig";
import type { SpeechPreference } from "../Interfaces/SpeechPreference";

import { CompanionLookReader } from "./CompanionLookReader";
import { LauncherPreferenceReader } from "./LauncherPreferenceReader";
import { ObserverPreferenceReader } from "./ObserverPreferenceReader";

/**
 * Older settings (a voice per language, a recognizer that is gone) are read as what they meant, so pace, volume and the
 * hands-free switch survive.
 */
export class SpeechPreferenceReader
{
  static read(value: unknown): SpeechPreference | null
  {
    if (typeof value !== "object" || value === null || Array.isArray(value)) {
      return null;
    }

    const record = value as Readonly<Record<string, unknown>>;
    const speed = record["speed"];
    const volume = record["volume"];
    const speedFits = typeof speed === "number" && speed >= SPEECH_SPEED.min && speed <= SPEECH_SPEED.max;
    const volumeFits = volume === undefined || (typeof volume === "number" && volume >= 0 && volume <= 1);

    if (typeof record["recognizerId"] !== "string" || !speedFits || !volumeFits || typeof record["autoListen"] !== "boolean" || typeof record["sendAudioToModel"] !== "boolean") {
      return null;
    }

    return {
      ...SpeechPreferenceReader.listening(record["recognizerId"], record["recognitionLanguage"]),
      voiceId: SpeechPreferenceReader.voice(record),
      speed,
      volume: volume ?? DEFAULT_SPEECH_PREFERENCE.volume,
      ...SpeechPreferenceReader.effect(record["effect"], record["effectStrength"]),
      autoListen: record["autoListen"],
      bargeIn: typeof record["bargeIn"] === "boolean" ? record["bargeIn"] : DEFAULT_SPEECH_PREFERENCE.bargeIn,
      // Missing, or a value the page no longer offers, reads as the default.
      listenTimeoutMinutes: LISTEN_TIMEOUT_MINUTES.find((minutes) => minutes === record["listenTimeoutMinutes"]) ?? DEFAULT_SPEECH_PREFERENCE.listenTimeoutMinutes,
      sendAudioToModel: record["sendAudioToModel"],
      look: CompanionLookReader.read(record["look"]),
      // Missing reads as the default name and no instructions.
      ...SpeechPreferenceReader.persona(record["name"], record["instructions"]),
      // A preset no longer built in reads as none.
      companionPreset: BUILT_IN_COMPANION_PRESETS.find((preset) => preset.id === record["companionPreset"])?.id ?? null,
      bubble: COMPANION_BUBBLES.find((bubble) => bubble === record["bubble"]) ?? DEFAULT_SPEECH_PREFERENCE.bubble,
      opacity: SpeechPreferenceReader.opacity(record["opacity"], DEFAULT_SPEECH_PREFERENCE.opacity),
      bubbleOpacity: SpeechPreferenceReader.opacity(record["bubbleOpacity"], DEFAULT_SPEECH_PREFERENCE.bubbleOpacity),
      // Missing reads as shown.
      nameTag: record["nameTag"] !== false,
      // Missing reads as shown, nearly solid.
      captions: record["captions"] !== false,
      captionOpacity: SpeechPreferenceReader.opacity(record["captionOpacity"], DEFAULT_SPEECH_PREFERENCE.captionOpacity),
      // Empty: the system's default.
      inputDevice: typeof record["inputDevice"] === "string" ? record["inputDevice"] : "",
      outputDevice: typeof record["outputDevice"] === "string" ? record["outputDevice"] : "",
      floating: record["floating"] === true,
      droppyPinned: record["droppyPinned"] === true,
      droppySize: DROPPY_SIZES.find((size) => size === record["droppySize"]) ?? DEFAULT_SPEECH_PREFERENCE.droppySize,
      droppyRecorded: record["droppyRecorded"] !== false,
      // Missing reads as both on.
      listeningOn: record["listeningOn"] !== false,
      speakingOn: record["speakingOn"] !== false,
      acpOn: record["acpOn"] === true,
      acpAgent: typeof record["acpAgent"] === "string" ? record["acpAgent"] : "",
      launcher: LauncherPreferenceReader.read(record["launcher"]),
      // Stored as `commentarySeconds` before observer mode had its name.
      observerSeconds: SpeechPreferenceReader.observerSeconds(record["observerSeconds"] ?? record["commentarySeconds"]),
      observer: ObserverPreferenceReader.read(record["observer"]),
      interactions: SpeechPreferenceReader.interactions(record["interactions"]),
      skillsOff: SpeechPreferenceReader.names(record["skillsOff"]),
    };
  }

  /** Each name once; anything else is left out. */
  private static names(value: unknown): readonly string[]
  {
    return Array.isArray(value) ? [...new Set(value.filter((name): name is string => typeof name === "string" && name.length > 0 && name.length <= 128))] : [];
  }

  /** Each one missing reads as on. */
  private static interactions(value: unknown): SpeechPreference["interactions"]
  {
    const record = typeof value === "object" && value !== null ? value as Readonly<Record<string, unknown>> : {};

    return {
      tripleClick: record["tripleClick"] !== false,
      moved: record["moved"] !== false,
      shaken: record["shaken"] !== false,
      resized: record["resized"] !== false,
    };
  }

  /** Missing, or an effect no longer offered, reads as none. */
  private static effect(effect: unknown, strength: unknown): Pick<SpeechPreference, "effect" | "effectStrength">
  {
    const strengthFits = typeof strength === "number" && strength >= VOICE_EFFECT_STRENGTH.min && strength <= VOICE_EFFECT_STRENGTH.max;

    return {
      effect: VOICE_EFFECTS.find((known) => known === effect) ?? DEFAULT_SPEECH_PREFERENCE.effect,
      effectStrength: strengthFits ? strength : DEFAULT_SPEECH_PREFERENCE.effectStrength,
    };
  }

  /** Within its bounds, else the default. */
  private static observerSeconds(value: unknown): number
  {
    return typeof value === "number" && value >= OBSERVER_SECONDS.min && value <= OBSERVER_SECONDS.max ? value : OBSERVER_SECONDS.default;
  }

  /** Missing or out of range reads as the default. */
  private static opacity(value: unknown, fallback: number): number
  {
    return typeof value === "number" && value >= OPACITY_RANGE.min && value <= OPACITY_RANGE.max ? value : fallback;
  }

  private static persona(name: unknown, instructions: unknown): Pick<SpeechPreference, "name" | "instructions">
  {
    const named = typeof name === "string" ? name.trim().slice(0, PERSONA_LIMITS.name) : "";

    return {
      name: named.length > 0 ? named : DEFAULT_SPEECH_PREFERENCE.name,
      instructions: typeof instructions === "string" ? instructions.slice(0, PERSONA_LIMITS.instructions) : "",
    };
  }

  private static listening(recognizerId: string, language: unknown): Pick<SpeechPreference, "recognizerId" | "recognitionLanguage">
  {
    return { recognizerId, recognitionLanguage: typeof language === "string" && language.length > 0 ? language : DETECT_LANGUAGE };
  }

  private static voice(record: Readonly<Record<string, unknown>>): string
  {
    const voiceId = record["voiceId"];

    if (typeof voiceId === "string" && voiceId.length > 0) {
      return voiceId;
    }

    return DEFAULT_SPEECH_PREFERENCE.voiceId;
  }
}
