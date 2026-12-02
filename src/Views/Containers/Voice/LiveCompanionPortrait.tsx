import { useCallback } from "react";

import type { SayEmotion } from "@/Application/Agents/Types/SayEmotion";
import type { CompanionLook } from "@/Application/Preferences/Interfaces/CompanionLook";
import type { CompanionBubble } from "@/Application/Preferences/Types/CompanionBubble";
import { ActivityBubble } from "@/Views/Components/Voice/ActivityBubble";
import { CompanionPortrait } from "@/Views/Components/Voice/CompanionPortrait";
import { NameTag } from "@/Views/Components/Voice/NameTag";
import { useLiveCompanion } from "@/Views/Hooks/Voice/useLiveCompanion";
import type { CompanionStatusStore } from "@/Views/Models/Voice/CompanionStatusStore";
import type { VoiceConversation } from "@/Views/Models/Voice/VoiceConversation";

/**
 * The same companion the chat shows, with the chat's voice and name tag. What it tries on and how it is delighted stay
 * the page's.
 */
export function LiveCompanionPortrait({ voice, status, nameTagOn, look, restMood, label, opacity, bubble, bubbleOpacity, sample }: {
  readonly voice: VoiceConversation;
  readonly status: CompanionStatusStore;
  readonly nameTagOn: boolean;
  readonly look: CompanionLook;
  readonly restMood: () => SayEmotion;
  readonly label: string;
  readonly opacity: number;
  readonly bubble: CompanionBubble;
  readonly bubbleOpacity: number;
  readonly sample: string | null;
})
{
  const live = useLiveCompanion(voice, status);
  const mood = useCallback((): SayEmotion => live.mood() ?? restMood(), [live, restMood]);

  return (
    <CompanionPortrait
      look={look}
      mood={mood}
      label={label}
      opacity={opacity}
      phase={live.phase}
      level={live.level}
      held={<ActivityBubble words={live.phase === "idle" ? sample : live.doing} look={bubble} opacity={bubbleOpacity} />}
      {...(nameTagOn ? { worn: <NameTag model={live.nameTag.model} context={live.nameTag.context} look={bubble} opacity={bubbleOpacity} /> } : {})}
    />
  );
}
