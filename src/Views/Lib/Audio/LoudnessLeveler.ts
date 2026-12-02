import { LOUDNESS } from "./Config/LoudnessConfig";

/**
 * A voice model says one sentence louder than the next. Measured on voiced moments only and brought most of the way to
 * the target, within ±6 dB; a later part of a sentence keeps its first part's gain, so nothing jumps inside one.
 */
export class LoudnessLeveler
{
  private gain = 1;

  /** `joined` marks a later part of the sentence before it. */
  level(samples: Float32Array, sampleRate: number, joined = false): Float32Array
  {
    if (!joined) {
      this.gain = LoudnessLeveler.gainFor(samples, sampleRate);
    }

    if (this.gain === 1) {
      return samples;
    }

    const leveled = new Float32Array(samples.length);

    for (let index = 0; index < samples.length; index += 1) {
      leveled[index] = LoudnessLeveler.bend((samples[index] ?? 0) * this.gain);
    }

    return leveled;
  }

  /** 1 for a sentence with no voiced moment. */
  static gainFor(samples: Float32Array, sampleRate: number): number
  {
    const frame = Math.max(1, Math.round(sampleRate * LOUDNESS.frameSeconds));
    let power = 0;
    let voiced = 0;

    for (let start = 0; start < samples.length; start += frame) {
      const end = Math.min(samples.length, start + frame);
      let sum = 0;

      for (let index = start; index < end; index += 1) {
        const sample = samples[index] ?? 0;

        sum += sample * sample;
      }

      const mean = sum / (end - start);

      if (Math.sqrt(mean) >= LOUDNESS.voicedFloor) {
        power += mean;
        voiced += 1;
      }
    }

    if (voiced === 0) {
      return 1;
    }

    const loudness = Math.sqrt(power / voiced);
    const full = LOUDNESS.target / loudness;

    return Math.min(LOUDNESS.maxGain, Math.max(LOUDNESS.minGain, full ** LOUDNESS.strength));
  }

  private static bend(sample: number): number
  {
    const size = Math.abs(sample);

    if (size <= LOUDNESS.knee) {
      return sample;
    }

    const room = 1 - LOUDNESS.knee;

    return Math.sign(sample) * (LOUDNESS.knee + room * Math.tanh((size - LOUDNESS.knee) / room));
  }
}
