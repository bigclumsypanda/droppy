import { Channel, invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";

import { NativeErrorMapper } from "@/Application/Errors/NativeErrorMapper";
import type { ComputerSoundPort } from "@/Application/Ports/Interfaces/ComputerSoundPort";
import type { SpeechPort } from "@/Application/Ports/Interfaces/SpeechPort";
import type { ComputerSoundEvent } from "@/Application/Speech/Interfaces/ComputerSoundEvent";
import type { ListenUpdate } from "@/Application/Speech/Interfaces/ListenUpdate";
import type { SpeechEngineSetupStep } from "@/Application/Speech/Interfaces/SpeechEngineSetupStep";
import type { SpeechInstallProgress } from "@/Application/Speech/Interfaces/SpeechInstallProgress";
import type { SpeechModelInfo } from "@/Application/Speech/Interfaces/SpeechModelInfo";
import type { SpeechModelLoad } from "@/Application/Speech/Interfaces/SpeechModelLoad";
import type { SpeechRuntimeChoices } from "@/Application/Speech/Interfaces/SpeechRuntimeChoices";
import type { SpokenPart } from "@/Application/Speech/Interfaces/SpokenPart";
import { ENGINE_SETUP_EVENT, INSTALL_PROGRESS_EVENT, MODEL_LOAD_EVENT } from "../Config/SpeechEventConfig";

/** Samples go as raw little-endian `f32` bodies. */
export class SpeechAdapter
{
  /** The flag and the sample rate. */
  private static readonly PART_HEAD = 5;

  static create(): SpeechPort & ComputerSoundPort
  {
    return {
      speechCatalog: () => SpeechAdapter.call<readonly SpeechModelInfo[]>("speech.catalog", {}),

      async installSpeechModel(id, onProgress)
      {
        const unlisten = await listen<SpeechInstallProgress>(INSTALL_PROGRESS_EVENT, (event) => {
          if (event.payload.id === id) {
            onProgress(event.payload);
          }
        });

        try {
          await SpeechAdapter.call<void>("speech.install", { request: { id } });
        } finally {
          unlisten();
        }
      },

      removeSpeechModel: (id) => SpeechAdapter.call<void>("speech.remove", { request: { id } }),

      speechRuntimes: () => SpeechAdapter.call<SpeechRuntimeChoices>("speech.runtimes", {}),

      chooseSpeechRuntime: (part, runtime) => SpeechAdapter.call<void>("speech.choose_runtime", { request: { part, runtime } }),

      async installSpeechRuntime(id, runtime, onProgress)
      {
        const unlisten = await listen<SpeechInstallProgress>(INSTALL_PROGRESS_EVENT, (event) => {
          if (event.payload.id === id) {
            onProgress(event.payload);
          }
        });

        try {
          await SpeechAdapter.call<void>("speech.install_runtime", { request: { id, runtime } });
        } finally {
          unlisten();
        }
      },

      writeChatTitle: (message) => SpeechAdapter.call<string | null>("titles.write", { request: { message } }),

      async setUpSpeechEngine(id, onStep)
      {
        const unlisten = await listen<SpeechEngineSetupStep>(ENGINE_SETUP_EVENT, (event) => {
          if (event.payload.id === id) {
            onStep(event.payload);
          }
        });

        try {
          await SpeechAdapter.call<void>("speech.set_up_engine", { request: { id } });
        } finally {
          unlisten();
        }
      },

      async speak(request, onPart)
      {
        let finish: () => void = () => undefined;

        // The command can settle before its last part is delivered: the sentence is over when that part came.
        const finished = new Promise<void>((resolve) => {
          finish = resolve;
        });

        const channel = new Channel<ArrayBuffer>((message) => {
          const part = SpeechAdapter.part(message);
          onPart(part);

          if (part.last) {
            finish();
          }
        });

        await SpeechAdapter.call<void>("speech.speak", { request, onPart: channel });
        await finished;
      },

      prepareVoice: (voiceId) => SpeechAdapter.call<void>("speech.prepare", { request: { voiceId } }),
      loadRecognizer: (recognizerId, language) => SpeechAdapter.call<void>("speech.load_recognizer", { request: { id: recognizerId, language } }),
      unloadSpeech: (part) => SpeechAdapter.call<void>("speech.unload", { request: { part } }),

      onModelLoad: (listener) => listen<SpeechModelLoad>(MODEL_LOAD_EVENT, (event) => listener(event.payload)),

      stopSpeaking: () => SpeechAdapter.call<void>("speech.stop_speaking", {}),

      startListening: (recognizerId, language) => SpeechAdapter.call<number>("speech.listen_start", { request: { id: recognizerId, language } }),

      async feedListening(session, samples)
      {
        const update = await SpeechAdapter.raw<{ finals: string[]; partial: string | null; speaking: boolean; level: number }>("speech.listen_feed", samples, { "x-listen-session": String(session) });

        return { finals: update.finals, partial: update.partial ?? null, speaking: update.speaking, level: update.level } satisfies ListenUpdate;
      },

      stopListening: (session) => SpeechAdapter.call<readonly string[]>("speech.listen_stop", { request: { session } }),

      transcribe: (recognizerId, language, samples) => SpeechAdapter.raw<string>("speech.transcribe", samples, { "x-speech-model": recognizerId, "x-speech-language": language }),

      startComputerSound: (request, onEvent) =>
        SpeechAdapter.call<{ session: number; ownVoiceExcluded: boolean }>("speech.sound_start", {
          request: { id: request.recognizerId, language: request.language },
          onEvent: new Channel<ComputerSoundEvent>((event) => onEvent({ finals: event.finals, speaking: event.speaking, ended: event.ended ?? null })),
        }),

      cutComputerSound: (session) => SpeechAdapter.call<string>("speech.sound_cut", { request: { session } }),
      stopComputerSound: (session) => SpeechAdapter.call<void>("speech.sound_stop", { request: { session } }),
    };
  }

  /** A flag byte, then (unless empty) a `u32` sample rate and `f32` samples. */
  private static part(message: ArrayBuffer): SpokenPart
  {
    const view = new DataView(message);
    const last = view.getUint8(0) === 1;

    if (message.byteLength < SpeechAdapter.PART_HEAD) {
      return { samples: new Float32Array(0), sampleRate: 0, last };
    }

    // Copied so they are aligned.
    return { samples: new Float32Array(message.slice(SpeechAdapter.PART_HEAD)), sampleRate: view.getUint32(1, true), last };
  }

  private static async raw<T>(command: string, samples: Float32Array, headers: Record<string, string>): Promise<T>
  {
    // f32 is little-endian on every desktop target.
    const bytes = new Uint8Array(samples.buffer, samples.byteOffset, samples.byteLength);

    try {
      return await invoke<T>(command, bytes, { headers });
    } catch (error) {
      throw NativeErrorMapper.fromPayload(error);
    }
  }

  private static async call<T>(command: string, args: Record<string, unknown>): Promise<T>
  {
    try {
      return await invoke<T>(command, args);
    } catch (error) {
      throw NativeErrorMapper.fromPayload(error);
    }
  }
}
