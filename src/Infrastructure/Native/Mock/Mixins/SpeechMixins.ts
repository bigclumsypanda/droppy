import type { ComputerSoundPort } from "@/Application/Ports/Interfaces/ComputerSoundPort";
import type { SpeechPort } from "@/Application/Ports/Interfaces/SpeechPort";
import type { SpeechModelInfo } from "@/Application/Speech/Interfaces/SpeechModelInfo";
import type { SpeechRuntimeInfo } from "@/Application/Speech/Interfaces/SpeechRuntimeInfo";

import type { MockNativeBridge } from "../Models/MockNativeBridge";

const MOCK_CPU: SpeechRuntimeInfo = {
  id: "cpu",
  backend: "cpu",
  device: "Browser CPU",
  vendor: null,
  integrated: false,
  api: null,
  memoryMb: 250,
  videoMemoryMb: 0,
  downloadMb: 0,
  ready: true,
};

const MOCK_SPEECH_MODELS: readonly SpeechModelInfo[] = [
  {
    id: "whisper-turbo",
    kind: "recognizer",
    title: "Whisper large-v3 turbo",
    languages: ["ru", "en"],
    sizeMb: 564,
    installed: true,
    languageChoice: true,
    engineMissing: false,
    engineSetup: false,
    gpu: false,
    runtimes: [MOCK_CPU],
    runtime: "cpu",
    paced: false,
    voices: [],
  },
  {
    id: "silero-vad",
    kind: "voiceActivity",
    title: "Silero VAD",
    languages: [],
    sizeMb: 2,
    installed: true,
    languageChoice: false,
    engineMissing: false,
    engineSetup: false,
    gpu: false,
    runtimes: [MOCK_CPU],
    runtime: "cpu",
    paced: false,
    voices: [],
  },
  {
    id: "supertonic-3",
    kind: "voice",
    title: "Supertonic 3",
    languages: ["ru", "en"],
    sizeMb: 129,
    installed: true,
    languageChoice: false,
    engineMissing: false,
    engineSetup: false,
    gpu: false,
    runtimes: [MOCK_CPU],
    runtime: "cpu",
    paced: true,
    voices: [{ id: "supertonic-3:0", name: "Ava", gender: "female" }, { id: "supertonic-3:6", name: "James", gender: "male" }],
  },
  {
    id: "qwen3-titles",
    kind: "titles",
    title: "Qwen3 0.6B",
    languages: [],
    sizeMb: 496,
    installed: true,
    languageChoice: false,
    engineMissing: false,
    engineSetup: false,
    gpu: false,
    runtimes: [MOCK_CPU],
    runtime: "cpu",
    paced: false,
    voices: [],
  },
];

const MOCK_SAMPLE_RATE = 22_050;

/**
 * Speech is a soft tone as long as the text would take to say (so playback, captions and the orb can be exercised
 * without models); listening hears nothing.
 */
export const speechMockMethods: ThisType<MockNativeBridge> & SpeechPort & ComputerSoundPort = {
  speechCatalog(this: MockNativeBridge)
  {
    return Promise.resolve(MOCK_SPEECH_MODELS);
  },

  installSpeechModel(this: MockNativeBridge, id, onProgress)
  {
    this.calls.push("installSpeechModel");
    onProgress({ id, received: 1, total: 1, unpacking: true });

    return Promise.resolve();
  },

  setUpSpeechEngine(this: MockNativeBridge, id, onStep)
  {
    this.calls.push("setUpSpeechEngine");
    onStep({ id, step: "check", share: 0.95 });

    return Promise.resolve();
  },

  removeSpeechModel(this: MockNativeBridge)
  {
    this.calls.push("removeSpeechModel");

    return Promise.resolve();
  },

  speechRuntimes(this: MockNativeBridge)
  {
    return Promise.resolve({ hardware: { cpu: { name: MOCK_CPU.device, threads: 4, memoryMb: 8192 }, cards: [] }, recognizer: "auto", voice: "auto" });
  },

  chooseSpeechRuntime(this: MockNativeBridge)
  {
    this.calls.push("chooseSpeechRuntime");

    return Promise.resolve();
  },

  installSpeechRuntime(this: MockNativeBridge, id, _runtime, onProgress)
  {
    this.calls.push("installSpeechRuntime");
    onProgress({ id, received: 1, total: 1, unpacking: false });

    return Promise.resolve();
  },

  writeChatTitle(this: MockNativeBridge)
  {
    this.calls.push("writeChatTitle");

    return Promise.resolve(null);
  },

  speak(this: MockNativeBridge, { text, speed }, onPart)
  {
    // About 14 characters a second, like a calm speaker.
    const seconds = Math.max(0.3, text.length / 14 / Math.max(0.5, speed));
    const samples = new Float32Array(Math.round(seconds * MOCK_SAMPLE_RATE));

    for (let index = 0; index < samples.length; index += 1) {
      const envelope = Math.min(1, index / 2000, (samples.length - index) / 2000);
      samples[index] = 0.08 * envelope * Math.sin((2 * Math.PI * 220 * index) / MOCK_SAMPLE_RATE);
    }

    onPart({ samples, sampleRate: MOCK_SAMPLE_RATE, last: true });

    return Promise.resolve();
  },

  prepareVoice(this: MockNativeBridge)
  {
    return Promise.resolve();
  },

  loadRecognizer(this: MockNativeBridge)
  {
    this.calls.push("loadRecognizer");

    return Promise.resolve();
  },

  unloadSpeech(this: MockNativeBridge)
  {
    this.calls.push("unloadSpeech");

    return Promise.resolve();
  },

  onModelLoad(this: MockNativeBridge)
  {
    return Promise.resolve(() => undefined);
  },

  stopSpeaking(this: MockNativeBridge)
  {
    return Promise.resolve();
  },

  startListening(this: MockNativeBridge)
  {
    this.calls.push("startListening");

    return Promise.resolve(1);
  },

  feedListening(this: MockNativeBridge)
  {
    return Promise.resolve({ finals: [], partial: null, speaking: false, level: 0 });
  },

  stopListening(this: MockNativeBridge)
  {
    this.calls.push("stopListening");

    return Promise.resolve([]);
  },

  transcribe(this: MockNativeBridge)
  {
    return Promise.resolve("");
  },

  startComputerSound(this: MockNativeBridge)
  {
    this.calls.push("startComputerSound");

    return Promise.resolve({ session: 1, ownVoiceExcluded: true });
  },

  cutComputerSound(this: MockNativeBridge)
  {
    return Promise.resolve("");
  },

  stopComputerSound(this: MockNativeBridge)
  {
    this.calls.push("stopComputerSound");

    return Promise.resolve();
  },
};
