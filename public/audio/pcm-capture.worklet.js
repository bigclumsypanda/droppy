/* global AudioWorkletProcessor, sampleRate, registerProcessor */
// Microphone capture for Droppy's local speech recognition. Runs on the audio
// thread: mixes the input to mono, resamples it to 16 kHz (linear) and posts
// 100 ms chunks of Float32 samples to the page. Loaded from the app's own
// origin, since the release CSP refuses blob: workers.
const TARGET_RATE = 16000;
const CHUNK = 1600;

class PcmCaptureProcessor extends AudioWorkletProcessor
{
  constructor()
  {
    super();
    this.step = sampleRate / TARGET_RATE;
    this.position = 0;
    this.previous = 0;
    this.buffer = new Float32Array(CHUNK);
    this.filled = 0;
  }

  process(inputs)
  {
    const input = inputs[0];

    if (input === undefined || input.length === 0) {
      return true;
    }

    const frames = input[0].length;
    const mono = new Float32Array(frames);

    for (const channel of input) {
      for (let index = 0; index < frames; index += 1) {
        mono[index] += channel[index] / input.length;
      }
    }

    // Resample: walk the target grid over this block, interpolating between samples.
    while (this.position < frames) {
      const base = Math.floor(this.position);
      const fraction = this.position - base;
      const left = base === 0 ? this.previous : mono[base - 1];
      const right = mono[base];
      this.buffer[this.filled] = left + (right - left) * fraction;
      this.filled += 1;

      if (this.filled === CHUNK) {
        this.port.postMessage(this.buffer, [this.buffer.buffer]);
        this.buffer = new Float32Array(CHUNK);
        this.filled = 0;
      }

      this.position += this.step;
    }

    this.position -= frames;
    this.previous = mono[frames - 1];

    return true;
  }
}

registerProcessor("droppy-pcm-capture", PcmCaptureProcessor);
