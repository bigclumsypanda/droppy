import type { ReactNode } from "react";

import type { SayEmotion } from "@/Application/Agents/Types/SayEmotion";
import type { CompanionLook } from "@/Application/Preferences/Interfaces/CompanionLook";

import type { VoicePhase } from "@/Views/Models/Voice/Interfaces/VoiceSnapshot";
import { VoiceOrb } from "./VoiceOrb";

const SILENT = (): number => 0;

export function CompanionPortrait({ look, mood, label, opacity = 1, phase = "idle", level = SILENT, held, worn, size = 264, onClick }: {
  readonly look: CompanionLook;
  readonly mood: () => SayEmotion;
  readonly label: string;
  readonly opacity?: number;
  readonly phase?: VoicePhase;
  readonly level?: () => number;
  readonly held?: ReactNode;
  readonly worn?: ReactNode;
  /** CSS pixels; what it holds and wears keeps the floating Droppy's proportions. */
  readonly size?: number;
  readonly onClick?: () => void;
})
{
  return (
    <div className="relative grid aspect-square w-full place-items-center overflow-hidden rounded-2xl border bg-muted/30">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_40%,color-mix(in_oklab,var(--voice)_22%,transparent),transparent_66%)]" />
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-[18%] bottom-[9%] h-[9%] rounded-[100%] bg-foreground/10 blur-lg" />
      <VoiceOrb
        size={size}
        phase={phase}
        level={level}
        mood={mood}
        look={look}
        label={label}
        className="relative"
        opacity={opacity}
        proportional
        {...(onClick === undefined ? {} : { onClick })}
        {...(held === undefined ? {} : { held })}
        {...(worn === undefined ? {} : { worn })}
      />
    </div>
  );
}
