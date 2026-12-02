/**
 * The pieces effects are built of, made on one context; every node and oscillator it made goes with `dispose`, so a
 * chain left behind keeps no oscillator running.
 */
export class VoiceEffectNodes
{
  private readonly context: BaseAudioContext;
  private readonly made: AudioNode[] = [];
  private readonly sources: AudioScheduledSourceNode[] = [];

  constructor(context: BaseAudioContext)
  {
    this.context = context;
  }

  gain(value: number): GainNode
  {
    const node = this.context.createGain();
    node.gain.value = value;

    return this.keep(node);
  }

  filter(type: BiquadFilterType, frequency: number, settings: { readonly q?: number; readonly gainDb?: number } = {}): BiquadFilterNode
  {
    const node = this.context.createBiquadFilter();
    node.type = type;
    node.frequency.value = frequency;
    node.Q.value = settings.q ?? Math.SQRT1_2;
    node.gain.value = settings.gainDb ?? 0;

    return this.keep(node);
  }

  delay(seconds: number): DelayNode
  {
    const node = this.context.createDelay(1);
    node.delayTime.value = seconds;

    return this.keep(node);
  }

  /** A sine `depth` either side of the parameter's own value. */
  sway(target: AudioParam, hz: number, depth: number): void
  {
    const oscillator = this.context.createOscillator();
    oscillator.frequency.value = hz;
    const scale = this.gain(depth);

    oscillator.connect(scale);
    scale.connect(target);
    oscillator.start();
    this.sources.push(oscillator);
    this.keep(oscillator);
  }

  /** What comes in, multiplied by a sine of `hz`. */
  ring(hz: number): GainNode
  {
    const node = this.gain(0);

    this.sway(node.gain, hz, 1);

    return node;
  }

  /** A soft clipper that keeps a full-scale sample at full scale: `drive` 1 hardly bends a voice. */
  shaper(drive: number): WaveShaperNode
  {
    const node = this.context.createWaveShaper();
    const curve = new Float32Array(2048);
    const top = Math.tanh(drive);

    for (let index = 0; index < curve.length; index += 1) {
      const x = (index / (curve.length - 1)) * 2 - 1;
      curve[index] = Math.tanh(drive * x) / top;
    }

    node.curve = curve;
    node.oversample = "2x";

    return this.keep(node);
  }

  /** A room's tail: stereo noise falling 60 dB over `decaySeconds`, the same every time. */
  hall(decaySeconds: number, preDelaySeconds: number): ConvolverNode
  {
    const node = this.context.createConvolver();
    const rate = this.context.sampleRate;
    const before = Math.round(preDelaySeconds * rate);
    const impulse = this.context.createBuffer(2, before + Math.round(decaySeconds * rate), rate);
    let seed = 0x2f6b_1d3;

    for (let channel = 0; channel < impulse.numberOfChannels; channel += 1) {
      const samples = impulse.getChannelData(channel);
      let smooth = 0;

      for (let index = before; index < samples.length; index += 1) {
        seed = (Math.imul(seed, 1_664_525) + 1_013_904_223) >>> 0;
        // One pole of smoothing: a room swallows the highest hiss first.
        smooth += ((seed / 0xffff_ffff) * 2 - 1 - smooth) * 0.45;
        samples[index] = smooth * Math.exp((-6.91 * (index - before)) / (decaySeconds * rate));
      }
    }

    node.buffer = impulse;

    return this.keep(node);
  }

  limiter(settings: { readonly thresholdDb: number; readonly kneeDb: number; readonly ratio: number; readonly attackSeconds: number; readonly releaseSeconds: number }): DynamicsCompressorNode
  {
    const node = this.context.createDynamicsCompressor();
    node.threshold.value = settings.thresholdDb;
    node.knee.value = settings.kneeDb;
    node.ratio.value = settings.ratio;
    node.attack.value = settings.attackSeconds;
    node.release.value = settings.releaseSeconds;

    return this.keep(node);
  }

  pan(value: number): StereoPannerNode
  {
    const node = this.context.createStereoPanner();
    node.pan.value = value;

    return this.keep(node);
  }

  dispose(): void
  {
    for (const source of this.sources) {
      try {
        source.stop();
      } catch {
        // Never started on a context already closed.
      }
    }

    for (const node of this.made) {
      node.disconnect();
    }

    this.sources.length = 0;
    this.made.length = 0;
  }

  private keep<Node extends AudioNode>(node: Node): Node
  {
    this.made.push(node);

    return node;
  }
}
