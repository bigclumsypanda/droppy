import { Download, LoaderCircle, Pause, Play } from "lucide-react";
import { useContext, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import { Button } from "@/Views/Components/Ui/button";
import { cn } from "@/Views/Lib/Cn/cn";
import type { WhiteboardItem } from "@/Views/Models/Voice/Types/WhiteboardItem";
import { WhiteboardWorkspaceContext } from "@/Views/Models/Voice/WhiteboardWorkspaceContext";

import { WhiteboardCard } from "./WhiteboardCards";

type Phrase = Extract<WhiteboardItem, { kind: "pronunciation" }>["items"][number];

type ClipState = { readonly state: "idle" | "making" | "failed" } | { readonly state: "ready"; readonly url: string; readonly seconds: number };

export function PronunciationCard({ item, order, className }: {
  readonly item: Extract<WhiteboardItem, { kind: "pronunciation" }>;
  readonly order: number;
  readonly className?: string;
})
{
  const { t } = useTranslation("voice");

  return (
    <WhiteboardCard kind="pronunciation" heading={item.title ?? t("whiteboard.pronunciation")} order={order} className={className}>
      <ol className="flex min-h-0 flex-1 flex-col gap-0.5 overflow-auto p-2">
        {item.items.map((phrase, index) => <PhraseRow key={`${index}-${phrase.text}`} number={index + 1} phrase={phrase} />)}
      </ol>
    </WhiteboardCard>
  );
}

function PhraseRow({ number, phrase }: { readonly number: number; readonly phrase: Phrase })
{
  const { t } = useTranslation("voice");
  const workspace = useContext(WhiteboardWorkspaceContext);
  const [clip, setClip] = useState<ClipState>({ state: "idle" });
  const [playing, setPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const audio = useRef<HTMLAudioElement | null>(null);

  // Never shown: the row is its face.
  useEffect(() => {
    if (clip.state !== "ready") {
      return;
    }

    const player = new Audio(clip.url);
    audio.current = player;
    let frame = 0;

    const follow = (): void => {
      setProgress(player.duration > 0 ? player.currentTime / player.duration : 0);

      if (!player.paused) {
        frame = requestAnimationFrame(follow);
      }
    };

    player.onplay = () => {
      setPlaying(true);
      frame = requestAnimationFrame(follow);
    };

    player.onpause = () => setPlaying(false);

    player.onended = () => {
      setPlaying(false);
      setProgress(1);
    };

    void player.play();

    return () => {
      cancelAnimationFrame(frame);
      player.pause();
      audio.current = null;
    };
  }, [clip]);

  const press = async (): Promise<void> => {
    const player = audio.current;

    if (player !== null) {
      if (player.paused) {
        player.currentTime = player.ended ? 0 : player.currentTime;
        void player.play();
      } else {
        player.pause();
      }

      return;
    }

    if (workspace === null) {
      setClip({ state: "failed" });

      return;
    }

    setClip({ state: "making" });

    try {
      const made = await workspace.pronounce(phrase.text, phrase.language);
      setClip({ state: "ready", url: made.url, seconds: made.seconds });
    } catch (error) {
      console.warn("[droppy] a pronunciation clip could not be made", error);
      setClip({ state: "failed" });
    }
  };

  const ready = clip.state === "ready" ? clip : null;
  const label = playing ? t("whiteboard.pause") : t("whiteboard.play", { text: phrase.text });

  return (
    <li className={cn("group/phrase flex min-w-0 items-center gap-3 rounded-lg px-2 py-2 transition-colors duration-200 hover:bg-accent/40", playing && "bg-voice/5")}>
      <span className="w-5 shrink-0 text-right text-sm tabular-nums text-muted-foreground">{number}.</span>
      <button
        type="button"
        className={cn(
          "grid size-9 shrink-0 place-items-center rounded-full border border-voice/30 bg-voice/10 text-voice outline-none transition-[background-color,transform] duration-200 hover:bg-voice/20 focus-visible:ring-2 focus-visible:ring-ring active:scale-95 disabled:opacity-60",
          playing && "bg-voice text-background hover:bg-voice/90",
        )}
        aria-label={label}
        title={label}
        disabled={clip.state === "making"}
        onClick={() => void press()}
      >
        {clip.state === "making" && <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />}
        {clip.state !== "making" && playing && <Pause aria-hidden="true" className="size-4 fill-current" />}
        {clip.state !== "making" && !playing && <Play aria-hidden="true" className="ml-0.5 size-4 fill-current" />}
      </button>
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="truncate text-base font-medium" lang={phrase.language ?? undefined} title={phrase.text}>{phrase.text}</span>
        {phrase.note !== null && <span className="text-xs text-muted-foreground">{phrase.note}</span>}
        {clip.state === "failed" && <span className="text-xs text-destructive">{workspace === null ? t("whiteboard.noVoice") : t("whiteboard.clipFailed")}</span>}
        <span aria-hidden="true" className={cn("h-0.5 w-full overflow-hidden rounded-full bg-foreground/5 transition-opacity duration-300", ready === null && "opacity-0")}>
          <span className="block h-full origin-left rounded-full bg-voice" style={{ transform: `scaleX(${progress})` }} />
        </span>
      </div>
      {ready !== null && (
        <div className="flex shrink-0 items-center gap-1 duration-300 animate-in fade-in-0">
          <span className="text-xs tabular-nums text-muted-foreground">{t("whiteboard.seconds", { seconds: ready.seconds.toFixed(1) })}</span>
          <Button asChild variant="ghost" size="icon" className="size-8 text-muted-foreground opacity-60 transition-opacity group-hover/phrase:opacity-100 focus-visible:opacity-100">
            <a href={ready.url} download={`${phrase.text.slice(0, 40).replace(/[^\p{L}\p{N}]+/gu, "-")}.wav`} aria-label={t("whiteboard.saveClip")} title={t("whiteboard.saveClip")}>
              <Download aria-hidden="true" className="size-4" />
            </a>
          </Button>
        </div>
      )}
    </li>
  );
}
