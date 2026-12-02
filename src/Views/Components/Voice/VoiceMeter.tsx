import { useEffect, useRef } from "react";

import { cn } from "@/Views/Lib/Cn/cn";
import { VOICE_CONFIG } from "@/Views/Models/Voice/Config/VoiceConfig";
import type { VoicePhase } from "@/Views/Models/Voice/Interfaces/VoiceSnapshot";

/**
 * Reads `level()` every frame and writes the bars' scale itself, so nothing re-renders. At rest it stops asking for
 * frames until the phase changes.
 */
export function VoiceMeter({ phase, level, className }: {
  readonly phase: VoicePhase;
  /** 0..1, read every frame. */
  readonly level: () => number;
  readonly className?: string;
})
{
  const rootRef = useRef<HTMLSpanElement | null>(null);
  const phaseRef = useRef(phase);
  const levelRef = useRef(level);

  const wakeRef = useRef<() => void>(() => undefined);

  useEffect(() => {
    phaseRef.current = phase;
    levelRef.current = level;
    wakeRef.current();
  }, [level, phase]);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      return;
    }

    let frame = 0;
    let smoothed = 0;
    let wave = 0;
    let last = performance.now();
    let asleep = false;

    const draw = (now: number): void => {
      const delta = Math.min(0.05, (now - last) / 1000);
      last = now;
      const current = phaseRef.current;
      const heard = current === "listening" || current === "speaking" ? Math.min(1, levelRef.current()) : 0;
      // Rise fast, fall slowly: a syllable shows, the gap after it does not flicker.
      smoothed += (heard - smoothed) * (1 - Math.exp(-delta * (heard > smoothed ? 22 : 7)));
      wave += ((current === "thinking" ? 1 : 0) - wave) * (1 - Math.exp(-delta * 5));

      const bars = rootRef.current?.children ?? [];

      for (let index = 0; index < bars.length; index += 1) {
        const bar = bars[index];
        const weight = VOICE_CONFIG.meterBars[index] ?? 1;
        const voiced = smoothed * weight * (0.7 + 0.3 * Math.sin(now / 90 + index * 1.9));
        const rolling = wave * (0.3 + 0.3 * Math.sin(now / 180 - index * 0.9));

        if (bar instanceof HTMLElement) {
          bar.style.transform = `scaleY(${Math.min(1, 0.2 + voiced * 1.6 + rolling).toFixed(3)})`;
        }
      }

      if (current === "idle" && smoothed < 0.001 && wave < 0.001) {
        asleep = true;

        return;
      }

      frame = requestAnimationFrame(draw);
    };

    wakeRef.current = () => {
      if (asleep) {
        asleep = false;
        last = performance.now();
        frame = requestAnimationFrame(draw);
      }
    };

    frame = requestAnimationFrame(draw);

    return () => {
      wakeRef.current = () => undefined;
      cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <span ref={rootRef} aria-hidden="true" data-phase={phase} className={cn("droppy-meter flex h-3.5 shrink-0 items-center gap-0.5", className)}>
      {VOICE_CONFIG.meterBars.map((_, index) => <span key={index} className="h-full w-[3px] rounded-full bg-current" />)}
    </span>
  );
}
