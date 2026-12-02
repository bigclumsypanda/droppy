import { type ReactNode, useEffect } from "react";

import { useVoiceSnapshot } from "@/Views/Hooks/Voice/useVoiceConversation";
import { useWhiteboards } from "@/Views/Hooks/Voice/useWhiteboards";
import type { WhiteboardsState } from "@/Views/Models/Voice/Interfaces/WhiteboardsState";
import type { VoiceConversation } from "@/Views/Models/Voice/VoiceConversation";
import { WhiteboardDescription } from "@/Views/Models/Voice/WhiteboardDescription";

/** Also notes for the agent what the newest whiteboard holds, so its next turn can add to it. */
export function WhiteboardsScope({ voice, children }: { readonly voice: VoiceConversation; readonly children: (whiteboards: WhiteboardsState) => ReactNode })
{
  const cues = useVoiceSnapshot(voice).cues;
  const whiteboards = useWhiteboards(cues);
  const items = whiteboards.whiteboards.at(-1)?.items;

  useEffect(() => voice.noteWhiteboard(WhiteboardDescription.lines(items ?? []), WhiteboardDescription.blocks(items ?? [])), [items, voice]);

  return children(whiteboards);
}
