import type { ListenUpdate } from "@/Application/Speech/Interfaces/ListenUpdate";
import type { SpeakRequest } from "@/Application/Speech/Interfaces/SpeakRequest";
import type { SpeechEngineSetupStep } from "@/Application/Speech/Interfaces/SpeechEngineSetupStep";
import type { SpeechInstallProgress } from "@/Application/Speech/Interfaces/SpeechInstallProgress";
import type { SpeechModelInfo } from "@/Application/Speech/Interfaces/SpeechModelInfo";
import type { SpeechModelLoad } from "@/Application/Speech/Interfaces/SpeechModelLoad";
import type { SpeechRuntimeChoices } from "@/Application/Speech/Interfaces/SpeechRuntimeChoices";
import type { SpokenPart } from "@/Application/Speech/Interfaces/SpokenPart";
import type { SpeechRuntimePart } from "@/Application/Speech/Types/SpeechRuntimePart";

/** Every model runs on this machine. Audio never travels as JSON; recognizers take 16 kHz mono samples. */
export interface SpeechPort
{
  speechCatalog(): Promise<readonly SpeechModelInfo[]>;
  installSpeechModel(id: string, onProgress: (progress: SpeechInstallProgress) => void): Promise<void>;
  removeSpeechModel(id: string): Promise<void>;
  speechRuntimes(): Promise<SpeechRuntimeChoices>;
  /** `auto` or a runtime id; a model loaded elsewhere ends and loads there on its next use. */
  chooseSpeechRuntime(part: SpeechRuntimePart, runtime: string): Promise<void>;
  /** What installed model `id` still needs to run on `runtime`. */
  installSpeechRuntime(id: string, runtime: string, onProgress: (progress: SpeechInstallProgress) => void): Promise<void>;
  /** The model is loaded for it and let go at once. Null when it is not installed or wrote nothing usable. */
  writeChatTitle(message: string): Promise<string | null>;
  /** Minutes and gigabytes; `onStep` hears each step as it starts. */
  setUpSpeechEngine(id: string, onStep: (step: SpeechEngineSetupStep) => void): Promise<void>;
  /** `onPart` hears its audio as it is made, in order, the last part marked; the promise settles after it. */
  speak(request: SpeakRequest, onPart: (part: SpokenPart) => void): Promise<void>;
  /** So the first sentence does not wait for it. */
  prepareVoice(voiceId: string): Promise<void>;
  /** So the first words said do not wait for it. */
  loadRecognizer(recognizerId: string, language: string): Promise<void>;
  /** Their memory (on the GPU too) is given back. */
  unloadSpeech(part: "voice" | "recognizer"): Promise<void>;
  onModelLoad(listener: (load: SpeechModelLoad) => void): Promise<() => void>;
  /** The user interrupted. */
  stopSpeaking(): Promise<void>;
  /** `language` `auto` detects; answers the session number. */
  startListening(recognizerId: string, language: string): Promise<number>;
  feedListening(session: number, samples: Float32Array): Promise<ListenUpdate>;
  /** Answers the phrases it still recognized. */
  stopListening(session: number): Promise<readonly string[]>;
  transcribe(recognizerId: string, language: string, samples: Float32Array): Promise<string>;
}
