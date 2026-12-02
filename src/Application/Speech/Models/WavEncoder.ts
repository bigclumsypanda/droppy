/**
 * Base64, the `input_audio` form OpenAI-compatible servers take. Silence is added at the end: llama.cpp's audio encoder
 * garbles the last words of a clip that stops right after the speech.
 */
export class WavEncoder
{
  private static readonly HEADER_BYTES = 44;

  static base64(samples: Float32Array, sampleRate: number, trailingSilenceSeconds: number): string
  {
    return WavEncoder.toBase64(WavEncoder.bytes(samples, sampleRate, trailingSilenceSeconds));
  }

  static bytes(samples: Float32Array, sampleRate: number, trailingSilenceSeconds: number): Uint8Array
  {
    const silence = Math.max(0, Math.round(sampleRate * trailingSilenceSeconds));
    const frames = samples.length + silence;
    const bytes = new Uint8Array(WavEncoder.HEADER_BYTES + frames * 2);
    const view = new DataView(bytes.buffer);

    WavEncoder.header(view, frames, sampleRate);

    for (let index = 0; index < samples.length; index += 1) {
      const sample = Math.max(-1, Math.min(1, samples[index] ?? 0));
      view.setInt16(WavEncoder.HEADER_BYTES + index * 2, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
    }

    return bytes;
  }

  private static header(view: DataView, frames: number, sampleRate: number): void
  {
    const text = (offset: number, value: string): void => {
      for (let index = 0; index < value.length; index += 1) {
        view.setUint8(offset + index, value.charCodeAt(index));
      }
    };

    text(0, "RIFF");
    view.setUint32(4, 36 + frames * 2, true);
    text(8, "WAVE");
    text(12, "fmt ");
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);
    view.setUint16(22, 1, true);
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, sampleRate * 2, true);
    view.setUint16(32, 2, true);
    view.setUint16(34, 16, true);
    text(36, "data");
    view.setUint32(40, frames * 2, true);
  }

  private static toBase64(bytes: Uint8Array): string
  {
    const chunk = 0x8000;
    let binary = "";

    for (let offset = 0; offset < bytes.length; offset += chunk) {
      binary += String.fromCharCode(...bytes.subarray(offset, offset + chunk));
    }

    return btoa(binary);
  }
}
