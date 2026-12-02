import { OBSERVER_CONFIG } from "@/Application/Agents/Config/ObserverConfig";
import { PI_PICTURES } from "@/Application/Agents/Pi/Config/PiPictureConfig";

import type { ObserverPreference } from "../Interfaces/ObserverPreference";

export const OBSERVER_PREFERENCE_RANGES: { readonly [Key in keyof ObserverPreference]: { readonly min: number; readonly max: number; readonly step: number; readonly default: number } } = {
  pictureSide: { min: 512, max: 2048, step: 128, default: OBSERVER_CONFIG.glanceSide },
  storyboardSide: { min: 512, max: 2560, step: 128, default: OBSERVER_CONFIG.glanceSide },
  frames: { min: 2, max: OBSERVER_CONFIG.storyboard.maxCount, step: 1, default: OBSERVER_CONFIG.storyboard.count },
  framesPerSecond: { min: 1, max: OBSERVER_CONFIG.storyboard.maxPerSecond, step: 1, default: OBSERVER_CONFIG.storyboard.perSecond },
  sensitivity: { min: 1, max: 20, step: 1, default: Math.round(OBSERVER_CONFIG.changedShare * 100) },
  quietSeconds: { min: 10, max: 300, step: 5, default: OBSERVER_CONFIG.quietMs / 1000 },
  soundSeconds: { min: 5, max: 60, step: 1, default: OBSERVER_CONFIG.soundEveryMs / 1000 },
  picturesKept: { min: 1, max: 10, step: 1, default: PI_PICTURES.keep },
  recordPerSecond: { min: 1, max: 6, step: 1, default: OBSERVER_CONFIG.recording.perSecond },
  recordFrames: { min: 2, max: 16, step: 1, default: OBSERVER_CONFIG.recording.frames },
  recordSide: { min: 384, max: 1280, step: 64, default: OBSERVER_CONFIG.recording.side },
};

export const DEFAULT_OBSERVER_PREFERENCE: ObserverPreference = {
  pictureSide: OBSERVER_PREFERENCE_RANGES.pictureSide.default,
  storyboardSide: OBSERVER_PREFERENCE_RANGES.storyboardSide.default,
  frames: OBSERVER_PREFERENCE_RANGES.frames.default,
  framesPerSecond: OBSERVER_PREFERENCE_RANGES.framesPerSecond.default,
  sensitivity: OBSERVER_PREFERENCE_RANGES.sensitivity.default,
  quietSeconds: OBSERVER_PREFERENCE_RANGES.quietSeconds.default,
  soundSeconds: OBSERVER_PREFERENCE_RANGES.soundSeconds.default,
  picturesKept: OBSERVER_PREFERENCE_RANGES.picturesKept.default,
  recordPerSecond: OBSERVER_PREFERENCE_RANGES.recordPerSecond.default,
  recordFrames: OBSERVER_PREFERENCE_RANGES.recordFrames.default,
  recordSide: OBSERVER_PREFERENCE_RANGES.recordSide.default,
};
