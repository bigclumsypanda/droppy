import { useSyncExternalStore } from "react";
import { useTranslation } from "react-i18next";

import type { CompanionLook } from "@/Application/Preferences/Interfaces/CompanionLook";
import type { CompanionBubble } from "@/Application/Preferences/Types/CompanionBubble";
import { ActivityBubble } from "@/Views/Components/Voice/ActivityBubble";
import { CompanionPortrait } from "@/Views/Components/Voice/CompanionPortrait";
import { NameTag } from "@/Views/Components/Voice/NameTag";
import { cn } from "@/Views/Lib/Cn/cn";
import type { CompanionStatusStore } from "@/Views/Models/Voice/CompanionStatusStore";
import type { VoicePhase } from "@/Views/Models/Voice/Interfaces/VoiceSnapshot";

const SAMPLE_MOOD = () => "happy" as const;

/** Its column is as wide as its portrait, whatever its caption says, so nothing beside it moves. */
const PORTRAIT_SIZE = 196;

export function SpeakingDroppy({ look, phase, level, onPlay, bubble, bubbleOpacity, opacity, status, nameTagOn, className }: {
  readonly look: CompanionLook;
  readonly phase: VoicePhase;
  /** 0..1, read every frame. */
  readonly level: () => number;
  readonly onPlay: () => void;
  readonly bubble: CompanionBubble;
  readonly bubbleOpacity: number;
  readonly opacity: number;
  /** None, no name tag. */
  readonly status?: CompanionStatusStore | undefined;
  readonly nameTagOn: boolean;
  readonly className?: string;
})
{
  const { t } = useTranslation("voice");
  const nameTag = useSyncExternalStore((listener) => status?.subscribe(listener) ?? (() => undefined), () => status?.current ?? null);
  const doing = phase === "thinking" || phase === "speaking" ? t(`phase.${phase}`) : null;

  return (
    <div className={cn("flex w-60 shrink-0 flex-col items-center gap-2", className)} data-testid="speaking-droppy">
      <CompanionPortrait
        look={look}
        mood={SAMPLE_MOOD}
        label={t("settings.sayIt")}
        opacity={opacity}
        phase={phase}
        level={level}
        size={PORTRAIT_SIZE}
        onClick={onPlay}
        held={<ActivityBubble words={doing} look={bubble} opacity={bubbleOpacity} />}
        {...(nameTagOn && nameTag !== null ? { worn: <NameTag model={nameTag.model} context={nameTag.context} look={bubble} opacity={bubbleOpacity} /> } : {})}
      />
      <span className="w-full truncate text-center text-xs text-muted-foreground">{t(phase === "speaking" ? "orb.speaking" : "settings.sayIt")}</span>
    </div>
  );
}
