import { useCallback, useSyncExternalStore } from "react";

import type { SayEmotion } from "@/Application/Agents/Types/SayEmotion";
import { BubbleActivity } from "@/Views/Models/Voice/BubbleActivity";
import type { CompanionStatusStore } from "@/Views/Models/Voice/CompanionStatusStore";
import type { CompanionStatus } from "@/Views/Models/Voice/Interfaces/CompanionStatus";
import type { VoicePhase } from "@/Views/Models/Voice/Interfaces/VoiceSnapshot";
import type { VoiceConversation } from "@/Views/Models/Voice/VoiceConversation";

import { useActivityWords } from "./useActivityWords";
import { useVoiceSnapshot } from "./useVoiceConversation";

export function useLiveCompanion(voice: VoiceConversation, status: CompanionStatusStore): {
  readonly phase: VoicePhase;
  readonly level: () => number;
  readonly mood: () => SayEmotion | null;
  readonly doing: string | null;
  readonly nameTag: CompanionStatus;
}
{
  const snapshot = useVoiceSnapshot(voice);
  const phase = snapshot.phase;
  const saying = useCallback(() => BubbleActivity.said(voice.snapshot().sentences, voice.agent.now()) !== null, [voice]);
  const doing = useActivityWords(voice.activity, { working: phase === "thinking" || phase === "speaking", dictating: BubbleActivity.dictating(snapshot.heard), here: true, saying });
  const level = useCallback(() => voice.level(), [voice]);
  // At rest the preview's own feeling.
  const mood = useCallback((): SayEmotion | null => (voice.snapshot().phase === "speaking" ? voice.agent.mood() : null), [voice]);
  const nameTag = useSyncExternalStore((listener) => status.subscribe(listener), () => status.current);

  return { phase, level, mood, doing, nameTag };
}
