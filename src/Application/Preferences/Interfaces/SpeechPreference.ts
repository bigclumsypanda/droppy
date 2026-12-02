import type { CompanionBubble } from "../Types/CompanionBubble";
import type { VoiceEffect } from "../Types/VoiceEffect";
import type { CompanionLook } from "./CompanionLook";
import type { InteractionPreference } from "./InteractionPreference";
import type { LauncherPreference } from "./LauncherPreference";
import type { ObserverPreference } from "./ObserverPreference";

export interface SpeechPreference
{
  /** A speech model id. */
  readonly recognizerId: string;
  /** A BCP 47 subtag, or `auto` to detect each phrase's. */
  readonly recognitionLanguage: string;
  /** Model and voice in it (`supertonic-3:0`), whatever the language. */
  readonly voiceId: string;
  /** 1 is the voice's own. */
  readonly speed: number;
  /** 0 (silent) to 1 (the voice as synthesized). */
  readonly volume: number;
  readonly effect: VoiceEffect;
  /** `VOICE_EFFECT_STRENGTH`. */
  readonly effectStrength: number;
  /** Listen again by itself after Droppy speaks (hands-free). */
  readonly autoListen: boolean;
  /** The user's voice cuts Droppy off while the microphone is open. */
  readonly bargeIn: boolean;
  /** 0 keeps it open. */
  readonly listenTimeoutMinutes: number;
  /** Experiment: the recording goes to models that hear (Gemma 4 E4B on llama.cpp) as audio next to its transcript. */
  readonly sendAudioToModel: boolean;
  readonly look: CompanionLook;
  /** The agent goes by this name. */
  readonly name: string;
  /** The last part of the agent's instructions. */
  readonly instructions: string;
  /** The preset a new chat wears (a built-in preset's id), the last one picked; null: the companion above. */
  readonly companionPreset: string | null;
  readonly bubble: CompanionBubble;
  /** `OPACITY_RANGE.min` to 1 (solid). */
  readonly opacity: number;
  /** Same range as `opacity`. */
  readonly bubbleOpacity: number;
  /** Says the chat's model and how full its context is. */
  readonly nameTag: boolean;
  readonly captions: boolean;
  /** Same range as `opacity`. */
  readonly captionOpacity: number;
  /** A media device id; empty for the system's default. */
  readonly inputDevice: string;
  /** An audio output device id; empty for the system's default. */
  readonly outputDevice: string;
  /** While Droppy is in the background. */
  readonly floating: boolean;
  /** It moves only when dragged. */
  readonly droppyPinned: boolean;
  /** Percent of the normal size (`DROPPY_SIZES`). */
  readonly droppySize: number;
  /** Off: left out of every capture. */
  readonly droppyRecorded: boolean;
  /** Off: the recognizer is not in memory. */
  readonly listeningOn: boolean;
  /** Off: the voice model is not in memory and answers are captions only. */
  readonly speakingOn: boolean;
  /**
   * An ACP agent on this computer (Claude Code) drives Droppy's voice, whiteboard and hands through Droppy's tools; off, the
   * agent is Droppy's own.
   */
  readonly acpOn: boolean;
  /** Registry id ("claude-acp"); empty: `ACP_DEFAULT_AGENT_ID`. */
  readonly acpAgent: string;
  readonly launcher: LauncherPreference;
  /** Seconds. */
  readonly observerSeconds: number;
  /** Read at each use. */
  readonly observer: ObserverPreference;
  readonly interactions: InteractionPreference;
  /** Built-in skills the user switched off, by name; only a switchable one counts. */
  readonly skillsOff: readonly string[];
}
