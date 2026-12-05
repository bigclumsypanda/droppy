import { useAuiState } from "@assistant-ui/react";
import { AlertCircle, Bell, BellRing, type LucideIcon, Mic, MicOff, RotateCcw, SkipForward } from "lucide-react";
import { type ReactNode, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import type { CompanionLook } from "@/Application/Preferences/Interfaces/CompanionLook";
import type { CompanionBubble } from "@/Application/Preferences/Types/CompanionBubble";
import { WordTimeline } from "@/Application/Speech/Models/WordTimeline";
import { ActivityBubble } from "@/Views/Components/Voice/ActivityBubble";
import { AgentCaption } from "@/Views/Components/Voice/AgentCaption";
import { NameTag } from "@/Views/Components/Voice/NameTag";
import { SaidSectionStrip } from "@/Views/Components/Voice/SaidSectionStrip";
import { VoiceMeter } from "@/Views/Components/Voice/VoiceMeter";
import { VoiceOrb } from "@/Views/Components/Voice/VoiceOrb";
import { useTurnRetry } from "@/Views/Hooks/Chat/useTurnRetry";
import { useActivityWords } from "@/Views/Hooks/Voice/useActivityWords";
import { useSoundingSection } from "@/Views/Hooks/Voice/useSoundingSection";
import { useTransitionedValue } from "@/Views/Hooks/Voice/useTransitionedValue";
import { useVoiceSnapshot } from "@/Views/Hooks/Voice/useVoiceConversation";
import { cn } from "@/Views/Lib/Cn/cn";
import { DocumentChatMetadataReader } from "@/Views/Models/Chat/AssistantUi/Runtime/DocumentChatMetadataReader";
import { DocumentChatTranscriptMapper } from "@/Views/Models/Chat/AssistantUi/Runtime/DocumentChatTranscriptMapper";
import { ProviderErrorExplanation } from "@/Views/Models/Chat/ProviderErrorExplanation";
import { BubbleActivity } from "@/Views/Models/Voice/BubbleActivity";
import { DROPPY_PLAIN_CLICKS } from "@/Views/Models/Voice/Config/DroppyNoticeTimes";
import { DroppyTaps } from "@/Views/Models/Voice/DroppyTaps";
import type { CompanionStatus } from "@/Views/Models/Voice/Interfaces/CompanionStatus";
import type { SaidLine } from "@/Views/Models/Voice/Interfaces/SaidLine";
import type { SpokenSentence } from "@/Views/Models/Voice/Interfaces/SpokenSentence";
import type { VoicePhase } from "@/Views/Models/Voice/Interfaces/VoiceSnapshot";
import type { Whiteboard } from "@/Views/Models/Voice/Interfaces/Whiteboard";
import type { WhiteboardsState } from "@/Views/Models/Voice/Interfaces/WhiteboardsState";
import { SaidSections } from "@/Views/Models/Voice/SaidSections";
import type { VoiceConversation } from "@/Views/Models/Voice/VoiceConversation";
import { Whiteboards } from "@/Views/Models/Voice/Whiteboards";

import { WhiteboardView } from "./WhiteboardView";

interface WhiteboardScene
{
  readonly intro: boolean;
  readonly shownId: string | null;
  /** Null while the chat's history is being read. */
  readonly thread: string | null;
  readonly running: boolean;
}

function sameScene(first: WhiteboardScene, second: WhiteboardScene): boolean
{
  return first.intro === second.intro && first.shownId === second.shownId && first.thread === second.thread;
}

/**
 * Only a request going out morphs the companion and the composer to their places: another chat opened, or one whose
 * history has just been read, shows at once (the whiteboard fades in instead).
 */
function sceneWithoutMorph(from: WhiteboardScene, to: WhiteboardScene): boolean
{
  return from.thread !== to.thread || (from.intro !== to.intro && !to.running);
}

const WHITEBOARD_WIDTH = "max-w-[67rem]";

const EXCHANGE_DOCKED = "droppy-exchange @container grid grid-cols-[auto_minmax(0,1fr)_auto] content-center items-start gap-x-5 gap-y-1.5 rounded-2xl py-4 pr-5 pl-4";
const STATUS_INTRO = "flex-col items-center";
const SOLID = { companion: 1, bubble: 1 } as const;

/**
 * On a narrow band, one row under the words. Never narrower than the button at its largest (16 high, 11:5): with only
 * "Ready" above it, the column would shrink to that word and the button would stick out.
 */
const STATUS_DOCKED =
  "col-start-3 row-span-2 row-start-1 min-w-[8.875rem] flex-col items-stretch self-stretch @max-2xl:col-span-2 @max-2xl:col-start-2 @max-2xl:row-span-1 @max-2xl:row-start-3 @max-2xl:min-w-0 @max-2xl:flex-row @max-2xl:items-center";

const EAR_BARS = [0.55, 1, 1, 0.55] as const;
/** Pixels. */
const EAR_BAR_REST = 4;
const EAR_BAR_REACH = 16;

const STILL_SENTENCES = 2;

/** The parts are the same elements in both layouts, so the composer keeps its draft and focus. */
export function VoiceWhiteboard({
  voice,
  whiteboards,
  whiteboardFrame,
  composer,
  onAnswer,
  onOpenVoiceSettings,
  onTurnDone,
  onPoke,
  look,
  away = false,
  bubble = "pixel",
  opacity = SOLID,
  inputOn = true,
  nameTag = null,
  place,
  opening = false,
}: {
  readonly voice: VoiceConversation;
  readonly whiteboards: WhiteboardsState;
  readonly whiteboardFrame: (html: string) => Promise<string>;
  readonly composer: ReactNode;
  readonly onAnswer: (text: string) => void;
  readonly onOpenVoiceSettings: () => void;
  /** "Notify me when done": the turn the user asked about has ended, with what was said in it. */
  readonly onTurnDone?: (said: string) => void;
  /** Each quick click on Droppy from the third; without it they are clicks. */
  readonly onPoke?: () => void;
  readonly look?: CompanionLook;
  /** Droppy is over the other windows: its place here stays empty until it comes back. */
  readonly away?: boolean;
  readonly bubble?: CompanionBubble;
  readonly inputOn?: boolean;
  readonly opacity?: { readonly companion: number; readonly bubble: number };
  /** None when the user switched it off. */
  readonly nameTag?: CompanionStatus | null;
  /** Absent for the chats outside projects. */
  readonly place?: string;
  /** Another project's runtime opens on a new chat first. */
  readonly opening?: boolean;
})
{
  const { t } = useTranslation("voice");
  const snapshot = useVoiceSnapshot(voice);
  const running = useAuiState((state) => state.thread.isRunning);
  const [notifyArmed, setNotifyArmed] = useState(false);
  const wasRunning = useRef(running);
  const phase: VoicePhase = running && !voice.hushed && snapshot.phase !== "speaking" ? "thinking" : snapshot.phase;
  // Between its sentences it is working again.
  const saying = useCallback(() => BubbleActivity.said(voice.snapshot().sentences, voice.agent.now()) !== null, [voice]);
  const doing = useActivityWords(voice.activity, { working: phase === "thinking" || phase === "speaking", dictating: BubbleActivity.dictating(snapshot.heard), here: !away, saying });
  // The layout and the whiteboard change in one view transition: two started together would skip each other.
  const thread = useAuiState((state) => state.threadListItem.id);
  // A chat whose history is still being read has no scene yet, so the whiteboard never shows the invitation for it and then
  // jumps to its whiteboards.
  const reading = useAuiState((state) => state.thread.isLoading);
  const loading = reading || (opening && whiteboards.whiteboards.length === 0);

  const scene = useMemo(
    () => ({ intro: !loading && whiteboards.whiteboards.length === 0, shownId: loading ? null : whiteboards.shown.whiteboard?.id ?? null, thread: loading ? null : thread, running }),
    [
      loading,
      running,
      whiteboards.whiteboards.length,
      whiteboards.shown.whiteboard?.id,
      thread,
    ],
  );

  const { intro, shownId, thread: shownThread } = useTransitionedValue(scene, sameScene, sceneWithoutMorph);
  // The chat on screen is not the one opened yet: the column stays unseen meanwhile, so neither an empty whiteboard nor one
  // frame of the new chat at full strength shows.
  const behind = scene.thread === null || shownThread !== scene.thread;
  const invitation = place === undefined ? t("caption.invitation") : t("caption.invitationIn", { name: place });
  const waiting = intro ? invitation : t("caption.placeholder");
  const shown = whiteboards.whiteboards.find((whiteboard) => whiteboard.id === shownId) ?? null;
  const dimmed = shown !== null && shown.id === whiteboards.shown.whiteboard?.id && whiteboards.shown.dimmed;
  const current = whiteboards.shown.pinned ? whiteboards.shown.whiteboard : Whiteboards.voiced(whiteboards.whiteboards);
  const [chosen, setChosen] = useState<{ readonly turn: string; readonly key: string } | null>(null);
  const [replayed, setReplayed] = useState<string | null>(null);
  const taps = useRef(new DroppyTaps());
  const lines = current?.lines ?? [];
  const chosenKey = chosen !== null && chosen.turn === `${current?.id}:${current?.turn}` && !running ? chosen.key : null;
  const picked = SaidSections.picked(lines, chosenKey);
  const sounding = useSoundingSection(voice, lines, { speaking: snapshot.phase === "speaking", replayed });

  useEffect(() => {
    if (wasRunning.current && !running && notifyArmed) {
      setNotifyArmed(false);
      // A long answer may have gone on over more than one whiteboard.
      onTurnDone?.(whiteboards.whiteboards.filter((whiteboard) => whiteboard.turn === current?.turn).map((whiteboard) => whiteboard.said).filter((said) => said.length > 0).join(" "));
    }

    wasRunning.current = running;
  }, [current?.turn, notifyArmed, onTurnDone, running, whiteboards.whiteboards]);

  // A turn that has ended is still to be heard until its speech has begun: its words are not shown ahead of the voice.
  const awaited = running || !snapshot.cues.open;

  const chosenLine = chosenKey === null ? null : picked;

  const sentences = useMemo(
    () => captionSentences(snapshot.sentences, current, { live: (!whiteboards.shown.pinned && chosenLine === null) || phase === "speaking", running: awaited, line: chosenLine }),
    [
      awaited,
      chosenLine,
      current,
      phase,
      whiteboards.shown.pinned,
      snapshot.sentences,
    ],
  );

  // Inside the whiteboard transition, so it never jumps after it.
  const whiteboardScrollRef = useRef<HTMLDivElement | null>(null);

  useLayoutEffect(() => {
    whiteboardScrollRef.current?.scrollTo({ top: 0 });
  }, [shownId]);

  // One fade in its final layout; a request going out morphs instead.
  const wasBehind = useRef(behind);

  useLayoutEffect(() => {
    const cameBack = wasBehind.current && !behind;
    wasBehind.current = behind;

    if (cameBack && !running && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      whiteboardScrollRef.current?.firstElementChild?.animate?.([{ opacity: 0 }, { opacity: 1 }], { duration: 260, easing: "ease-out" });
    }
  }, [behind, running]);

  const now = useCallback(() => voice.agent.now(), [voice]);
  const level = useCallback(() => voice.level(), [voice]);
  const mood = useCallback(() => voice.agent.mood(), [voice]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent): void => {
      if (event.key === "Escape" && !event.defaultPrevented && phase === "speaking") {
        voice.interrupt();
      }
    };

    window.addEventListener("keydown", onKey);

    return () => window.removeEventListener("keydown", onKey);
  }, [phase, voice]);

  const orbAction = (): void => {
    if (onPoke !== undefined && taps.current.tap() > DROPPY_PLAIN_CLICKS) {
      onPoke();

      return;
    }

    if (phase === "speaking") {
      voice.interrupt();

      return;
    }

    void voice.toggleListening();
  };

  // A form's answers go out as lines for the agent; the headline names them instead.
  const request = /^Form #\d+ answers:/u.test(current?.request ?? "") ? t("caption.formAnswers") : current?.request ?? "";
  const replayable = !running && phase !== "speaking" && picked !== null;

  const replay = (line: SaidLine): void => {
    setReplayed(line.key);
    voice.replay(line);
  };

  const pick = (key: string): void => {
    if (current !== null) {
      setChosen({ turn: `${current.id}:${current.turn}`, key });
    }
  };

  return (
    // The composer is sticky at the foot, so everything shares one width and the scrollbar sits at the column's edge.
    <div
      ref={whiteboardScrollRef}
      className="flex h-full min-h-0 flex-col overflow-y-auto [scrollbar-gutter:stable_both-edges]"
      data-layout={intro ? "intro" : "docked"}
      data-testid="voice-whiteboard"
    >
      <div className={cn("mx-auto flex min-h-full w-full flex-col px-6", WHITEBOARD_WIDTH, behind && "invisible")}>
        <div className={cn("flex-none", intro ? "flex flex-1 flex-col justify-end pb-3" : "pt-3")}>
          {
            /*
             * The same four parts in both layouts: stacked and centred as the invitation, on the exchange band once docked.
             * On a narrow band the phase and its actions go under the words, so the request keeps the whole line.
             */
          }
          <div
            data-phase={phase}
            className={intro ? "flex flex-col items-center gap-3 text-center" : EXCHANGE_DOCKED}
          >
            <div data-companion-spot className={cn("relative [view-transition-name:droppy-orb]", !intro && "col-start-1 row-span-2 row-start-1 self-center py-1 @max-2xl:row-end-4")}>
              {away ? <div aria-hidden="true" className={intro ? "size-[184px]" : "size-[124px]"} data-testid="voice-orb-away" /> : (
                <VoiceOrb
                  className="duration-300 animate-in fade-in-0"
                  size={intro ? 184 : 124}
                  phase={phase}
                  level={level}
                  mood={mood}
                  onClick={orbAction}
                  label={t(`orb.${phase}`)}
                  opacity={opacity.companion}
                  held={<ActivityBubble words={doing} look={bubble} opacity={opacity.bubble} />}
                  {...(nameTag === null ? {} : { worn: <NameTag model={nameTag.model} context={nameTag.context} look={bubble} opacity={opacity.bubble} /> })}
                  {...(look === undefined ? {} : { look })}
                />
              )}
            </div>
            {/* Wide, the listen button stands big under the phase and its actions; narrow, it closes their row, small. */}
            <div
              className={cn("flex gap-x-2 gap-y-3 [view-transition-name:droppy-status]", intro ? STATUS_INTRO : STATUS_DOCKED)}
            >
              <div className="flex h-7 items-center gap-2">
                <VoiceMeter phase={phase} level={level} />
                <PhaseLabel phase={phase} />
                {phase === "speaking" && <PhaseAction icon={SkipForward} label={t("caption.skip")} onClick={() => voice.interrupt()} />}
                {replayable && <PhaseAction icon={RotateCcw} label={t("caption.replay")} onClick={() => replay(picked)} />}
                {running && onTurnDone !== undefined && (
                  <PhaseAction
                    icon={notifyArmed ? BellRing : Bell}
                    label={t(notifyArmed ? "caption.notifyArmed" : "caption.notify")}
                    pressed={notifyArmed}
                    onClick={() => setNotifyArmed((armed) => !armed)}
                  />
                )}
              </div>
              <ListenButton listening={snapshot.listening} level={level} inputOn={inputOn} onToggle={() => void voice.toggleListening()} />
            </div>
            <div className={cn("min-w-0 [view-transition-name:droppy-voice]", intro ? "w-full max-w-xl" : "col-start-2 row-start-2 max-w-[78ch] @max-2xl:col-end-4")}>
              {
                // With the strip under it, the caption keeps the height of its tallest part (unseen copies in the same
                // cell): pointing along the parts never moves the strip out from under the pointer.
              }
              <div className="grid">
                {!intro && lines.length > 1 && lines.map((line) => (
                  <p key={line.key} aria-hidden="true" className="invisible col-start-1 row-start-1 text-base leading-relaxed text-pretty">
                    {line.text}
                  </p>
                ))}
                <div className="col-start-1 row-start-1 min-w-0">
                  <AgentCaption
                    sentences={sentences}
                    now={now}
                    placeholder={phase === "thinking" ? "" : waiting}
                  />
                </div>
              </div>
            </div>
            <div className={cn("min-w-0 [view-transition-name:droppy-user]", intro ? "w-full max-w-xl" : "col-start-2 row-start-1 @max-2xl:col-end-4")}>
              {request.length > 0 && (
                <div
                  role="heading"
                  aria-level={2}
                  title={request}
                  className={cn("line-clamp-2 min-h-6 font-semibold tracking-tight text-balance duration-500 animate-in fade-in-0 slide-in-from-bottom-1", intro ? "text-2xl" : "text-xl leading-7")}
                >
                  {request}
                </div>
              )}
            </div>
            {!intro && lines.length > 1 && (
              <SaidSectionStrip
                className="col-span-full row-start-3 mt-1.5 @max-2xl:row-start-4"
                lines={lines}
                picked={picked?.key ?? null}
                sounding={sounding}
                disabled={running}
                onPick={pick}
              />
            )}
          </div>
          <div className={cn("mx-auto flex w-full flex-col", intro && "max-w-xl")}>
            {snapshot.error !== null && <VoiceProblem error={snapshot.error} onOpenVoiceSettings={onOpenVoiceSettings} />}
            <TurnProblem />
          </div>
        </div>
        {!intro && (
          <div className="flex flex-1 flex-col pt-3 [view-transition-name:droppy-whiteboard]">
            {shown !== null && (
              <WhiteboardView
                key={shown.id}
                whiteboard={shown}
                dimmed={dimmed}
                interactive={!running && shown === whiteboards.whiteboards.at(-1)}
                whiteboardFrame={whiteboardFrame}
                onAnswer={onAnswer}
              />
            )}
          </div>
        )}
        <div className={cn("flex-none", intro ? "flex flex-1 flex-col items-center pt-5" : "droppy-composer-dock sticky bottom-0 z-10 pt-6 pb-4")}>
          <div className={cn("w-full [view-transition-name:droppy-composer]", intro && "max-w-2xl")}>{composer}</div>
        </div>
      </div>
    </div>
  );
}

/**
 * While a turn runs and nothing is spoken yet, nothing: the streaming reply is never shown raw, it would flash and then
 * be replaced by the timed words.
 */
function captionSentences(
  live: readonly SpokenSentence[],
  whiteboard: Whiteboard | null,
  state: { readonly live: boolean; readonly running: boolean; readonly line: SaidLine | null },
): readonly SpokenSentence[]
{
  if (state.live && live.length > 0) {
    return live;
  }

  if (state.running && state.live) {
    return [];
  }

  if (whiteboard === null || whiteboard.said.length === 0) {
    return [];
  }

  if (state.line !== null) {
    return [{ id: `still-${state.line.key}`, source: "still", emotion: "neutral", text: state.line.text, startsAt: -1, duration: 0, words: WordTimeline.of(state.line.text, 0) }];
  }

  const tail = (whiteboard.said.match(/[^.!?…]+[.!?…]*["»”)]*\s*/gu) ?? [whiteboard.said]).slice(-STILL_SENTENCES).join("").trim();

  return [{ id: `still-${whiteboard.id}`, source: "still", emotion: "neutral", text: tail, startsAt: -1, duration: 0, words: WordTimeline.of(tail, 0) }];
}

/** Retry has the agent go on from where the turn stopped (news through the chat's conductor, `useTurnRetry`). */
function TurnProblem()
{
  const { t } = useTranslation("editor");
  const message = useAuiState((state) => state.thread.messages.at(-1));
  const retry = useTurnRetry();
  // It waits to go (Droppy may still be speaking) and is not sent twice.
  const [retried, setRetried] = useState<string | null>(null);

  if (message?.role !== "assistant" || DocumentChatTranscriptMapper.statusFromUi(message.status) !== "error") {
    return null;
  }

  const error = DocumentChatMetadataReader.assistantMetadata(message)?.error ?? null;

  if (error === null) {
    return null;
  }

  return (
    <div role="alert" className="mt-3 flex items-start gap-2 rounded-lg bg-destructive/10 px-3 py-2 text-left text-xs text-destructive duration-300 animate-in fade-in-0">
      <AlertCircle aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
      <div className="min-w-0 flex-1">
        <p className="font-medium">{t(ProviderErrorExplanation.keyFor(error), { defaultValue: t("chat.errors.unknown") })}</p>
        {error.message.length > 0 && <p className="break-words opacity-80">{error.message}</p>}
        {error.retryable && <p className="opacity-80">{t("chat.retryHint")}</p>}
      </div>
      {retry !== null && (
        <button
          type="button"
          disabled={retried === message.id}
          className="-my-0.5 flex h-6 shrink-0 items-center gap-1.5 rounded-md px-2 font-medium outline-none transition-colors hover:bg-destructive/10 focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
          data-testid="turn-retry"
          onClick={() => {
            setRetried(message.id);
            retry();
          }}
        >
          <RotateCcw aria-hidden="true" className="size-3.5" />
          {t("chat.retry")}
        </button>
      )}
    </div>
  );
}

function PhaseAction({ icon: Icon, label, onClick, pressed }: { readonly icon: LucideIcon; readonly label: string; readonly onClick: () => void; readonly pressed?: boolean })
{
  return (
    <button
      type="button"
      aria-pressed={pressed}
      className="-mr-1.5 flex h-6 items-center gap-1.5 rounded-md px-1.5 text-xs font-medium text-muted-foreground outline-none transition-colors duration-300 animate-in fade-in-0 hover:bg-foreground/5 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
      onClick={onClick}
    >
      <Icon aria-hidden="true" className="size-3.5" />
      {label}
    </button>
  );
}

function ListenButton({ listening, level, onToggle, inputOn }: { readonly listening: boolean; readonly level: () => number; readonly onToggle: () => void; readonly inputOn: boolean })
{
  const { t } = useTranslation("voice");
  const barsRef = useRef<HTMLSpanElement>(null);
  const Icon = listening ? MicOff : Mic;
  const hint = t(listening ? "mic.stopHint" : "mic.startHint");

  useEffect(() => {
    const bars = [...(barsRef.current?.parentElement?.querySelectorAll<HTMLElement>("[data-ear-bar]") ?? [])];

    if (!listening) {
      for (const bar of bars) {
        bar.style.removeProperty("height");
      }

      return;
    }

    let frame = 0;

    const draw = (): void => {
      const heard = Math.min(1, level() * 3);

      bars.forEach((bar, index) => {
        bar.style.height = `${Math.round(EAR_BAR_REST + heard * EAR_BAR_REACH * (EAR_BARS[index] ?? 1))}px`;
      });

      frame = requestAnimationFrame(draw);
    };

    frame = requestAnimationFrame(draw);

    return () => cancelAnimationFrame(frame);
  }, [level, listening]);

  return (
    <div className="flex min-h-12 flex-1 items-center justify-center @max-2xl:min-h-0 @max-2xl:flex-none">
      <button
        type="button"
        aria-label={t(listening ? "mic.stop" : "mic.start")}
        aria-pressed={listening}
        disabled={!inputOn}
        className="droppy-ear group/ear flex aspect-[11/5] h-full max-h-16 min-h-12 shrink-0 items-center justify-center gap-1.5 rounded-2xl outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-40 disabled:saturate-0 @max-2xl:ml-1 @max-2xl:aspect-[3/2] @max-2xl:h-7 @max-2xl:min-h-0 @max-2xl:rounded-lg"
        data-testid="listen-button"
        title={inputOn ? hint : t("mic.offHint")}
        onClick={onToggle}
      >
        <span ref={barsRef} aria-hidden="true" className="droppy-ear-bar @max-2xl:hidden" data-ear-bar="" />
        <span aria-hidden="true" className="droppy-ear-bar @max-2xl:hidden" data-ear-bar="" />
        <Icon aria-hidden="true" className="mx-1 size-5 shrink-0 @max-2xl:mx-0 @max-2xl:size-3.5" />
        <span aria-hidden="true" className="droppy-ear-bar @max-2xl:hidden" data-ear-bar="" />
        <span aria-hidden="true" className="droppy-ear-bar @max-2xl:hidden" data-ear-bar="" />
      </button>
    </div>
  );
}

function PhaseLabel({ phase }: { readonly phase: VoicePhase })
{
  const { t } = useTranslation("voice");

  return (
    <p key={phase} className="text-xs font-medium text-muted-foreground duration-300 animate-in fade-in-0 slide-in-from-left-1" aria-live="polite">
      {t(`phase.${phase}`)}
    </p>
  );
}

function VoiceProblem({ error, onOpenVoiceSettings }: { readonly error: string; readonly onOpenVoiceSettings: () => void })
{
  const { t } = useTranslation("voice");
  const denied = error === "microphone-denied";

  return (
    <div role="alert" className="mt-3 flex items-center gap-2 rounded-lg bg-destructive/10 px-3 py-2 text-left text-xs text-destructive duration-300 animate-in fade-in-0">
      <AlertCircle aria-hidden="true" className="size-3.5 shrink-0" />
      <span className="min-w-0 flex-1">{denied ? t("problem.microphoneDenied") : t("problem.listening", { message: error })}</span>
      {!denied && (
        <button type="button" className="shrink-0 font-medium underline-offset-2 hover:underline" onClick={onOpenVoiceSettings}>
          {t("problem.openVoice")}
        </button>
      )}
    </div>
  );
}
