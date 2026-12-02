import { useAuiState } from "@assistant-ui/react";
import { Keyboard } from "lucide-react";
import { type MouseEvent, type PointerEvent, useCallback, useRef } from "react";
import { useTranslation } from "react-i18next";

import { ComposerSendStopButton } from "@/Views/Components/Chat/ComposerSendStopButton";
import { UserLine } from "@/Views/Components/Voice/UserLine";
import { VoiceWave } from "@/Views/Components/Voice/VoiceWave";
import { useStopTurn } from "@/Views/Hooks/Chat/useStopTurn";
import { useVoiceSnapshot } from "@/Views/Hooks/Voice/useVoiceConversation";
import type { VoiceConversation } from "@/Views/Models/Voice/VoiceConversation";

/** Lies over the typing controls, which stay mounted underneath (the draft is kept); pressing it closes the microphone. */
export function ComposerVoiceSurface({ voice, interruptible }: {
  readonly voice: VoiceConversation;
  readonly interruptible: boolean;
})
{
  const { t } = useTranslation("voice");
  const { t: chat } = useTranslation("editor");
  const stopTurn = useStopTurn();
  const running = useAuiState((state) => state.thread.isRunning);
  const snapshot = useVoiceSnapshot(voice);
  const level = useCallback(() => voice.level(), [voice]);
  const pointerRef = useRef<number | null>(null);
  const pointer = useCallback(() => pointerRef.current, []);

  const follow = (event: PointerEvent<HTMLElement>): void => {
    const box = event.currentTarget.getBoundingClientRect();

    pointerRef.current = box.width > 0 ? Math.min(1, Math.max(0, (event.clientX - box.left) / box.width)) : null;
  };

  const active = snapshot.listening;
  const listening = snapshot.phase === "listening" || snapshot.phase === "idle";

  const type = (event: MouseEvent<HTMLElement>): void => {
    const composer = event.currentTarget.closest("[data-voice]");

    void voice.toggleListening().then(() => composer?.querySelector<HTMLElement>('[contenteditable="true"]')?.focus());
  };

  return (
    <div
      className="droppy-wave absolute inset-0 overflow-hidden rounded-[inherit]"
      data-active={active}
      data-testid="voice-surface"
      // Off, it is inert: out of the tab order and of what a screen reader reads.
      inert={!active}
      onPointerMove={follow}
      onPointerLeave={() => {
        pointerRef.current = null;
      }}
    >
      <VoiceWave active={active} agent={snapshot.phase === "speaking"} level={level} pointer={pointer} className="absolute inset-0 size-full" />
      <button
        type="button"
        className="absolute inset-0 cursor-text rounded-[inherit] outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
        aria-label={t("wave.type")}
        title={t("wave.typeHint")}
        onClick={type}
      />
      <div className="droppy-wave-words pointer-events-none relative flex h-full items-center gap-3 px-3">
        <span className="droppy-wave-type flex h-8 shrink-0 items-center rounded-full px-2 text-muted-foreground" aria-hidden="true">
          <Keyboard className="size-4 shrink-0" />
          <span className="droppy-wave-type-label overflow-hidden text-xs font-medium whitespace-nowrap">{t("wave.type")}</span>
        </span>
        <div className="min-w-0 flex-1">
          {listening && <UserLine finals={snapshot.heard.finals.join(" ")} partial={snapshot.heard.partial} live={active} label={t("wave.you")} />}
          {!listening && <p className="text-center text-sm italic text-muted-foreground">{t(interruptible ? "wave.paused" : "wave.muted")}</p>}
        </div>
        <span className="pointer-events-auto grid size-8 shrink-0 place-items-center">
          {running && <ComposerSendStopButton running disabled={false} label={chat("chat.stop")} onClick={stopTurn} />}
        </span>
      </div>
    </div>
  );
}
