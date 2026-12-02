import { WAVE } from "./Config/WaveConfig";
import type { WaveColors } from "./Interfaces/WaveColors";
import type { WaveFrame } from "./Interfaces/WaveFrame";

export class WavePainter
{
  /** Its text color where a token is missing. */
  static colors(element: Element): WaveColors
  {
    const style = getComputedStyle(element);
    const token = (name: string): string => style.getPropertyValue(name).trim() || style.color;

    return { user: token("--voice-flow"), agent: token("--voice") };
  }

  static paint(context: CanvasRenderingContext2D, size: { readonly width: number; readonly height: number }, frame: WaveFrame, colors: WaveColors): void
  {
    const { width, height } = size;

    context.clearRect(0, 0, width, height);

    if (frame.presence <= WAVE.gone) {
      return;
    }

    for (const [color, share] of [[colors.user, 1 - frame.tone], [colors.agent, frame.tone]] as const) {
      if (share > 0.01) {
        WavePainter.layers(context, size, frame, { color, share });
      }
    }

    WavePainter.clear(context, size, frame);
  }

  /**
   * One mask over the finished water, since a theme color (OKLCH) cannot be faded to its own transparent in a
   * gradient: fading to plain `transparent` goes gray.
   */
  private static clear(context: CanvasRenderingContext2D, size: { readonly width: number; readonly height: number }, frame: WaveFrame): void
  {
    // From the highest crest of this frame (the tallest layer, the swell under the pointer) down to the bottom.
    const surface = size.height * (1 - WAVE.depth * Math.min(1.2, frame.presence));
    const swell = size.height * (WAVE.ripple * (1 + WAVE.reachStir * frame.reach) + WAVE.swell * frame.level + WAVE.slosh * Math.min(4, Math.abs(frame.speed)) + WAVE.reachLift * frame.reach);
    const fade = context.createLinearGradient(0, Math.max(0, surface - swell * 1.5), 0, size.height);

    fade.addColorStop(0, "black");
    fade.addColorStop(0.2, "black");
    fade.addColorStop(1, "transparent");
    context.globalAlpha = 1;
    context.globalCompositeOperation = "destination-in";
    context.fillStyle = fade;
    context.fillRect(0, 0, size.width, size.height);
    context.globalCompositeOperation = "source-over";
  }

  private static layers(context: CanvasRenderingContext2D, size: { readonly width: number; readonly height: number }, frame: WaveFrame, ink: { readonly color: string; readonly share: number }): void
  {
    const { width, height } = size;
    const surface = height * (1 - WAVE.depth * Math.min(1.2, frame.presence));
    const lively = 1 + WAVE.reachStir * frame.reach;
    const swell = height * (WAVE.ripple * lively + WAVE.swell * frame.level + WAVE.slosh * Math.min(4, Math.abs(frame.speed))) * Math.min(1, frame.presence);
    const rise = (at: number): number => -height * WAVE.reachLift * frame.reach * Math.exp(-(((at - frame.reachAt) / WAVE.reachWidth) ** 2));

    context.fillStyle = ink.color;
    context.strokeStyle = ink.color;
    context.lineWidth = 1.5;

    for (const [index, layer] of WAVE.layers.entries()) {
      const phase = frame.time * layer.drift + index * 1.9;

      context.beginPath();
      context.moveTo(0, height);

      for (let x = 0; x <= width + WAVE.step; x += WAVE.step) {
        context.lineTo(x, WavePainter.height(x / width, phase, layer.waves) * swell * layer.gain + surface + rise(x / width) * layer.gain);
      }

      context.lineTo(width, height);
      context.closePath();
      context.globalAlpha = layer.fill * ink.share * Math.min(1, frame.presence);
      context.fill();

      if (layer.crest > 0) {
        context.beginPath();

        for (let x = 0; x <= width + WAVE.step; x += WAVE.step) {
          context.lineTo(x, WavePainter.height(x / width, phase, layer.waves) * swell * layer.gain + surface + rise(x / width) * layer.gain);
        }

        context.globalAlpha = layer.crest * ink.share * Math.min(1, frame.presence);
        context.stroke();
      }
    }
  }

  /** `at` is 0..1 across the surface; answers -1..1, calmer toward the edges. */
  private static height(at: number, phase: number, waves: number): number
  {
    const calm = 0.35 + 0.65 * Math.sin(Math.PI * Math.min(1, Math.max(0, at))) ** 2;
    const run = at * Math.PI * 2 * waves;

    return (Math.sin(run + phase) * 0.65 + Math.sin(run * 1.7 - phase * 1.3) * 0.35) * calm;
  }
}
