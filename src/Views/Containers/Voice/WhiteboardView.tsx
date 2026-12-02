import { useMemo } from "react";
import { useTranslation } from "react-i18next";

import { WHITEBOARD_GRID } from "@/Application/Agents/Config/PresentationToolConfig";

import { ActionCard } from "@/Views/Components/Voice/ActionCard";
import { CopyMenu } from "@/Views/Components/Voice/CopyMenu";
import { FormCard } from "@/Views/Components/Voice/FormCard";
import { MediaCard } from "@/Views/Components/Voice/MediaCard";
import { PronunciationCard } from "@/Views/Components/Voice/PronunciationCard";
import { ChoicesCard, DrawingCard, FrameCard, ImageCard, MarkdownCard } from "@/Views/Components/Voice/WhiteboardCards";
import { cn } from "@/Views/Lib/Cn/cn";
import { BlockText } from "@/Views/Models/Voice/BlockText";
import type { Whiteboard } from "@/Views/Models/Voice/Interfaces/Whiteboard";
import type { AnsweredItem, VisualItem, WhiteboardItem } from "@/Views/Models/Voice/Types/WhiteboardItem";
import { WhiteboardLayout } from "@/Views/Models/Voice/WhiteboardLayout";

/** More than four share a two-column grid. */
const TILE_GRIDS: Readonly<Record<number, string>> = {
  1: "[grid-template-rows:minmax(min-content,1fr)]",
  2: "[grid-template-rows:repeat(2,minmax(min-content,1fr))] @3xl:[grid-template-columns:repeat(2,minmax(0,1fr))] @3xl:[grid-template-rows:minmax(min-content,1fr)]",
  3: "[grid-template-columns:repeat(2,minmax(0,1fr))] [grid-template-rows:repeat(2,minmax(min-content,1fr))] [&>:first-child]:row-span-2",
};

const MANY_TILES = "[grid-template-columns:repeat(2,minmax(0,1fr))] auto-rows-[minmax(min-content,1fr)]";

/**
 * Placed on the whiteboard grid (the agent's `area`s, `WhiteboardLayout`), everything takes exactly the cells the agent named;
 * unplaced, it shares the whiteboard as tiles with answers to pick under them. A card never scrolls inside: a whiteboard that
 * holds more than fits scrolls as a whole.
 */
export function WhiteboardView({ whiteboard, dimmed, interactive, whiteboardFrame, onAnswer }: {
  readonly whiteboard: Whiteboard;
  readonly dimmed: boolean;
  /** The newest whiteboard, nothing running; a question the user already went on from stays closed. */
  readonly interactive: boolean;
  readonly whiteboardFrame: (html: string) => Promise<string>;
  readonly onAnswer: (text: string) => void;
})
{
  const visuals = whiteboard.items.filter((item): item is VisualItem => !isAnswered(item));
  const questions = whiteboard.items.filter(isAnswered);

  const areas = useMemo(() => {
    const arranged = WhiteboardLayout.arrange(whiteboard.items);

    return arranged === null ? null : WhiteboardLayout.settle(arranged);
  }, [whiteboard.items]);

  if (areas !== null) {
    return (
      <div
        className={cn("grid content-start gap-3 transition-[opacity,filter] duration-700 ease-out", dimmed && "opacity-40 grayscale")}
        // Rows are as tall as what they hold: a card never stretches into empty space to fill the whiteboard.
        style={{ gridTemplateColumns: `repeat(${WHITEBOARD_GRID.columns}, minmax(0, 1fr))`, gridTemplateRows: `repeat(${WHITEBOARD_GRID.rows}, auto)` }}
        aria-busy={dimmed}
        data-testid="whiteboard"
        data-whiteboard={whiteboard.number}
        data-layout="grid"
      >
        {whiteboard.items.map((item, index) => {
          const area = areas[index];

          return (
            <div
              key={item.id}
              className="flex min-w-0 flex-col"
              style={area === undefined ? undefined : { gridColumn: `${area.column} / span ${area.columns}`, gridRow: `${area.row} / span ${area.rows}` }}
            >
              <WhiteboardTile item={item} order={index} whiteboardFrame={whiteboardFrame} onAnswer={onAnswer} interactive={interactive} />
            </div>
          );
        })}
      </div>
    );
  }

  return (
    <div
      className={cn("@container relative flex flex-1 flex-col gap-3 transition-[opacity,filter] duration-700 ease-out", dimmed && "opacity-40 grayscale")}
      aria-busy={dimmed}
      data-testid="whiteboard"
      data-whiteboard={whiteboard.number}
    >
      {whiteboard.items.length === 0 && <SpokenWhiteboard whiteboard={whiteboard} />}
      {visuals.length > 0 && (
        <div className={cn("grid flex-1 gap-3", TILE_GRIDS[visuals.length] ?? MANY_TILES)}>
          {visuals.map((item, index) => <VisualTile key={item.id} item={item} order={index} whiteboardFrame={whiteboardFrame} />)}
        </div>
      )}
      {questions.map((item, index) => (
        <QuestionTile
          key={item.id}
          item={item}
          order={visuals.length + index}
          onAnswer={onAnswer}
          interactive={interactive}
          whiteboardFrame={whiteboardFrame}
          className={cn("shrink-0", visuals.length === 0 && "my-auto")}
        />
      ))}
    </div>
  );
}

function WhiteboardTile({ item, order, whiteboardFrame, onAnswer, interactive }: {
  readonly item: WhiteboardItem;
  readonly order: number;
  readonly whiteboardFrame: (html: string) => Promise<string>;
  readonly onAnswer: (text: string) => void;
  readonly interactive: boolean;
})
{
  if (isAnswered(item)) {
    return <QuestionTile item={item} order={order} onAnswer={onAnswer} interactive={interactive} whiteboardFrame={whiteboardFrame} className="flex-1" />;
  }

  return <VisualTile item={item} order={order} whiteboardFrame={whiteboardFrame} />;
}

function QuestionTile({ item, order, whiteboardFrame, onAnswer, interactive, className }: {
  readonly item: AnsweredItem;
  readonly order: number;
  readonly whiteboardFrame: (html: string) => Promise<string>;
  readonly onAnswer: (text: string) => void;
  readonly interactive: boolean;
  readonly className: string;
})
{
  if (item.kind === "action") {
    return <ActionCard item={item} order={order} onAnswer={onAnswer} disabled={!interactive} className={className} />;
  }

  if (item.kind === "form") {
    return <FormCard item={item} order={order} onAnswer={onAnswer} disabled={!interactive} className={className} />;
  }

  return <ChoicesCard item={item} order={order} onAnswer={onAnswer} disabled={!interactive} answer={item.answer} whiteboardFrame={whiteboardFrame} className={className} />;
}

function VisualTile({ item, order, whiteboardFrame }: {
  readonly item: VisualItem;
  readonly order: number;
  readonly whiteboardFrame: (html: string) => Promise<string>;
})
{
  switch (item.kind) {
    case "markdown":
      return <MarkdownCard item={item} order={order} className="flex-1" />;
    case "html":
      return <FrameCard item={item} order={order} whiteboardFrame={whiteboardFrame} className="flex-1" />;
    case "svg":
      return <DrawingCard item={item} order={order} whiteboardFrame={whiteboardFrame} className="flex-1" />;
    case "image":
      return <ImageCard item={item} order={order} whiteboardFrame={whiteboardFrame} className="flex-1" />;
    case "media":
      return <MediaCard item={item} order={order} className="flex-1" />;
    case "pronunciation":
      return <PronunciationCard item={item} order={order} className="flex-1" />;
  }
}

/** One `say` per row with when it was said, so a long piece of work reads as a log, not one paragraph. */
function SpokenWhiteboard({ whiteboard }: { readonly whiteboard: Whiteboard })
{
  const { t, i18n } = useTranslation("voice");

  if (whiteboard.lines.length === 0) {
    return null;
  }

  const clock = new Intl.DateTimeFormat(i18n.language, { hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" });
  const day = new Intl.DateTimeFormat(i18n.language, { day: "numeric", month: "short" });
  const today = new Date().toDateString();
  const when = (at: string): string => (new Date(at).toDateString() === today ? clock.format(new Date(at)) : `${day.format(new Date(at))} ${clock.format(new Date(at))}`);

  return (
    <CopyMenu read={(block) => BlockText.of(block, whiteboard.lines.map((line) => line.text).join("\n\n"))}>
      <div className="droppy-whiteboard-card droppy-selectable mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center py-2" data-testid="spoken-whiteboard">
        <h3 className="sr-only">{t("whiteboard.said")}</h3>
        <ol className="flex flex-col divide-y divide-border/60">
          {whiteboard.lines.map((line, index) => (
            <li key={index} className="grid grid-cols-[auto_1fr] items-baseline gap-3 py-2 first:pt-0 last:pb-0" data-testid="spoken-line">
              {line.at === null && <span aria-hidden="true" />}
              {line.at !== null && (
                <time dateTime={line.at} title={new Date(line.at).toLocaleString(i18n.language)} className="min-w-16 font-mono text-xs whitespace-nowrap text-muted-foreground tabular-nums">
                  {when(line.at)}
                </time>
              )}
              <p className="text-base leading-relaxed text-pretty">{line.text}</p>
            </li>
          ))}
        </ol>
      </div>
    </CopyMenu>
  );
}

function isAnswered(item: WhiteboardItem): item is AnsweredItem
{
  return item.kind === "choices" || item.kind === "form" || item.kind === "action";
}
