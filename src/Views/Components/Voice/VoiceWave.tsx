import { useEffect, useRef } from "react";

import { WAVE } from "@/Views/Models/Voice/Config/WaveConfig";
import { WaveMotion } from "@/Views/Models/Voice/WaveMotion";
import { WavePainter } from "@/Views/Models/Voice/WavePainter";

/** Nothing re-renders while it moves, and the frames stop once the water is gone. */
export function VoiceWave({ active, agent, level, pointer, className }: {
  readonly active: boolean;
  /** Droppy's voice, else the user's. */
  readonly agent: boolean;
  /** 0..1, read every frame. */
  readonly level: () => number;
  /** 0..1 from its left edge (null while away), read every frame. */
  readonly pointer: () => number | null;
  readonly className?: string;
})
{
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const inputRef = useRef({ active, agent, level, pointer });
  const wakeRef = useRef<() => void>(() => undefined);

  useEffect(() => {
    inputRef.current = { active, agent, level, pointer };
    wakeRef.current();
  }, [active, agent, level, pointer]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d") ?? null;

    if (canvas === null || context === null) {
      return;
    }

    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const motion = new WaveMotion({ still });
    const size = { width: 0, height: 0 };
    let colors = WavePainter.colors(canvas);
    let frame = 0;
    let last = performance.now();

    const draw = (now: number): void => {
      const input = inputRef.current;
      const water = motion.step((now - last) / 1000, { active: input.active, agent: input.agent, level: input.level(), pointer: input.pointer() });

      last = now;
      WavePainter.paint(context, size, water, colors);
      frame = !still && (input.active || motion.flowing) ? requestAnimationFrame(draw) : 0;
    };

    const wake = (): void => {
      if (frame === 0) {
        last = performance.now() - WAVE.longestStep * 1000;
        frame = requestAnimationFrame(draw);
      }
    };

    const fit = (): void => {
      const ratio = Math.min(2, window.devicePixelRatio || 1);

      size.width = canvas.clientWidth;
      size.height = canvas.clientHeight;
      canvas.width = Math.round(size.width * ratio);
      canvas.height = Math.round(size.height * ratio);
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      wake();
    };

    // The theme and the color set are attributes of the document.
    const themeWatch = new MutationObserver(() => {
      colors = WavePainter.colors(canvas);
      wake();
    });

    const sizeWatch = new ResizeObserver(fit);

    themeWatch.observe(document.documentElement, { attributes: true, attributeFilter: ["class", "style", "data-palette"] });
    sizeWatch.observe(canvas);
    wakeRef.current = wake;
    fit();

    return () => {
      cancelAnimationFrame(frame);
      themeWatch.disconnect();
      sizeWatch.disconnect();
      wakeRef.current = () => undefined;
    };
  }, []);

  return <canvas ref={canvasRef} aria-hidden="true" className={className} data-testid="voice-wave" />;
}
