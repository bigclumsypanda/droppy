import { AudioDevices } from "./AudioDevices";
import { CAPTURE_WORKLET_URL } from "./Config/MicrophoneConfig";

/**
 * 16 kHz mono chunks of about 100 ms (what the local recognizer takes), with the browser's echo cancellation, noise
 * suppression and gain control on.
 */
export class MicrophoneStream
{
  private context: AudioContext | null = null;
  private stream: MediaStream | null = null;
  private node: AudioWorkletNode | null = null;
  private analyser: AnalyserNode | null = null;
  private levels: Uint8Array<ArrayBuffer> | null = null;

  async open(onChunk: (samples: Float32Array) => void): Promise<void>
  {
    this.close();

    const stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        channelCount: 1,
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
        ...(AudioDevices.input === "" ? {} : { deviceId: { exact: AudioDevices.input } }),
      },
    });

    const context = new AudioContext();

    // WebKit (macOS) makes a context suspended until it is resumed: a suspended one hears nothing.
    if (context.state === "suspended") {
      await context.resume();
    }

    await context.audioWorklet.addModule(CAPTURE_WORKLET_URL);

    const source = context.createMediaStreamSource(stream);
    const node = new AudioWorkletNode(context, "droppy-pcm-capture");
    const analyser = context.createAnalyser();

    analyser.fftSize = 512;
    node.port.onmessage = (event: MessageEvent<Float32Array>) => onChunk(event.data);
    source.connect(analyser);
    source.connect(node);

    this.stream = stream;
    this.context = context;
    this.node = node;
    this.analyser = analyser;
    this.levels = new Uint8Array(new ArrayBuffer(analyser.fftSize));
  }

  /** 0..1. */
  level(): number
  {
    if (this.analyser === null || this.levels === null) {
      return 0;
    }

    this.analyser.getByteTimeDomainData(this.levels);
    let sum = 0;

    for (const value of this.levels) {
      const centered = (value - 128) / 128;
      sum += centered * centered;
    }

    return Math.min(1, Math.sqrt(sum / this.levels.length) * 5);
  }

  close(): void
  {
    this.node?.port.close();
    this.node?.disconnect();
    this.stream?.getTracks().forEach((track) => track.stop());
    void this.context?.close();
    this.node = null;
    this.stream = null;
    this.context = null;
    this.analyser = null;
    this.levels = null;
  }
}
