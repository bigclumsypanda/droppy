import { useEffect, useState } from "react";

import { SECTION_SOUNDING_POLL_MS } from "@/Views/Models/Voice/Config/WhiteboardConfig";
import type { SaidLine } from "@/Views/Models/Voice/Interfaces/SaidLine";
import { SaidSections } from "@/Views/Models/Voice/SaidSections";
import type { VoiceConversation } from "@/Views/Models/Voice/VoiceConversation";

export function useSoundingSection(voice: VoiceConversation, lines: readonly SaidLine[], state: { readonly speaking: boolean; readonly replayed: string | null }): string | null
{
  const [sounding, setSounding] = useState<string | null>(null);
  const { speaking, replayed } = state;

  useEffect(() => {
    if (!speaking) {
      setSounding(null);

      return;
    }

    const look = (): void => setSounding(SaidSections.sounding(lines, { sentences: voice.snapshot().sentences, now: voice.agent.now(), replayed }));

    look();

    const timer = window.setInterval(look, SECTION_SOUNDING_POLL_MS);

    return () => window.clearInterval(timer);
  }, [lines, replayed, speaking, voice]);

  return sounding;
}
