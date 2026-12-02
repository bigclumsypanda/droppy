import type { CompanionPresetRecord } from "@/Application/Persistence/Interfaces/CompanionPresetRecord";

import { DEFAULT_SPEECH_PREFERENCE, PERSONA_LIMITS } from "../Config/SpeechPreferenceConfig";
import type { CompanionPersona } from "../Interfaces/CompanionPersona";
import type { CompanionPreset } from "../Interfaces/CompanionPreset";
import { CompanionLookReader } from "./CompanionLookReader";

/** A row written by a newer or broken build still reads: unknown look parts are the default's, as on the Droppy page. */
export class CompanionPresetCodec
{
  static decode(record: CompanionPresetRecord): CompanionPreset
  {
    return {
      id: record.id,
      name: record.name,
      look: CompanionLookReader.read(CompanionPresetCodec.json(record.look)),
      persona: CompanionPresetCodec.persona(CompanionPresetCodec.json(record.persona)),
    };
  }

  /** `createdAt` is kept by the row once written (an upsert leaves it). */
  static encode(preset: CompanionPreset, at: string): CompanionPresetRecord
  {
    return { id: preset.id, name: preset.name, look: JSON.stringify(preset.look), persona: JSON.stringify(preset.persona), createdAt: at, updatedAt: at };
  }

  static persona(value: unknown): CompanionPersona
  {
    const record = typeof value === "object" && value !== null ? (value as Readonly<Record<string, unknown>>) : {};
    const named = record["name"];
    const name = typeof named === "string" ? named.trim().slice(0, PERSONA_LIMITS.name) : "";
    const instructions = record["instructions"];

    return {
      name: name.length > 0 ? name : DEFAULT_SPEECH_PREFERENCE.name,
      instructions: typeof instructions === "string" ? instructions.slice(0, PERSONA_LIMITS.instructions) : "",
    };
  }

  private static json(text: string): unknown
  {
    try {
      return JSON.parse(text) as unknown;
    } catch {
      return null;
    }
  }
}
