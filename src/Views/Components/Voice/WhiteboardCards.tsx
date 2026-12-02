import { Check } from "lucide-react";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import { InlineMarkdown } from "@/Views/Components/Chat/InlineMarkdown";
import { MarkdownText } from "@/Views/Components/Chat/MarkdownText";
import { Button } from "@/Views/Components/Ui/button";
import { CopyMenu } from "@/Views/Components/Voice/CopyMenu";
import { DrawingFrame, PictureFrame } from "@/Views/Components/Voice/PictureFrame";
import { PictureViewer } from "@/Views/Components/Voice/PictureViewer";
import { cn } from "@/Views/Lib/Cn/cn";
import { BlockText } from "@/Views/Models/Voice/BlockText";
import { WHITEBOARD_KIND_ICONS } from "@/Views/Models/Voice/Config/WhiteboardKindIcons";
import { FrameHeightProbe } from "@/Views/Models/Voice/FrameHeightProbe";
import { FrameMenuProbe } from "@/Views/Models/Voice/FrameMenuProbe";
import type { CopyableText } from "@/Views/Models/Voice/Interfaces/CopyableText";
import type { ViewedPicture } from "@/Views/Models/Voice/Types/ViewedPicture";
import type { WhiteboardItem } from "@/Views/Models/Voice/Types/WhiteboardItem";

/** As tall as what it holds (or its tile, when taller) and never scrolls inside: the whiteboard scrolls instead. */
export function WhiteboardCard({ kind, heading, meta, order, children, className, copyable }: {
  readonly kind: WhiteboardItem["kind"];
  readonly heading?: string | null;
  readonly meta?: string | null;
  readonly order: number;
  readonly children: ReactNode;
  readonly className?: string | undefined;
  readonly copyable?: (card: HTMLElement) => CopyableText;
})
{
  const { t } = useTranslation("voice");
  const Icon = WHITEBOARD_KIND_ICONS[kind];

  return (
    <CopyMenu read={copyable ?? ((card) => BlockText.of(card, BlockText.card(card, heading ?? null)))}>
      <section
        className={cn("droppy-whiteboard-card droppy-selectable @container/card flex flex-col overflow-hidden rounded-xl border bg-card shadow-xs", className)}
        style={{ animationDelay: `${order * 90}ms` }}
      >
        {heading !== undefined && heading !== null && (
          <header className="droppy-card-header grid h-10 shrink-0 grid-cols-[minmax(1.5rem,1fr)_minmax(0,auto)_minmax(1.5rem,1fr)] items-center gap-3 border-b pr-3 pl-2">
            <span className="flex min-w-0 items-center gap-2 text-xs text-muted-foreground">
              <span className="grid size-6 shrink-0 place-items-center rounded-md bg-voice/10 text-voice">
                <Icon aria-hidden="true" className="size-3.5" />
              </span>
              <span className="sr-only truncate @md/card:not-sr-only">{t(`inspector.kinds.${kind}`)}</span>
            </span>
            <h3 className="truncate text-center text-sm font-medium" title={heading}>
              <InlineMarkdown text={heading} />
            </h3>
            <span className="truncate text-right text-xs text-muted-foreground">{meta}</span>
          </header>
        )}
        {children}
      </section>
    </CopyMenu>
  );
}

/** All in one row up to four, three to a row for five or six (the last row centred). Narrow cards stack them. */
const CHOICE_COLUMNS: Readonly<Partial<Record<number, string>>> = {
  2: "@md:[--choice-columns:2]",
  3: "@lg:[--choice-columns:3]",
  4: "@md:[--choice-columns:2] @3xl:[--choice-columns:4]",
  5: "@md:[--choice-columns:2] @2xl:[--choice-columns:3]",
  6: "@md:[--choice-columns:2] @2xl:[--choice-columns:3]",
};

export function ChoicesCard({ item, order, onAnswer, disabled, answer, whiteboardFrame, className }: {
  readonly item: Extract<WhiteboardItem, { kind: "choices" }>;
  readonly order: number;
  /** Remote pictures never load in the window itself. */
  readonly whiteboardFrame: (html: string) => Promise<string>;
  readonly onAnswer: (text: string) => void;
  readonly disabled: boolean;
  /** Once the user went on: the answers it names stay marked. */
  readonly answer: string | null;
  readonly className?: string;
})
{
  const { t } = useTranslation("voice");
  const [picks, setPicked] = useState<readonly string[]>([]);
  const [sent, setSent] = useState(false);
  const locked = disabled || sent || answer !== null || item.picked !== null;
  // What the agent recorded wins; else the answers the user's words name.
  const recorded = item.picked?.map((number) => item.options[number - 1]?.label ?? "") ?? null;
  const picked = recorded ?? (answer === null ? picks : item.options.map((option) => option.label).filter((label) => answer.includes(label)));
  const skipped = item.picked !== null && item.picked.length === 0;

  const choose = (label: string): void => {
    if (locked) {
      return;
    }

    if (!item.multiple) {
      setPicked([label]);
      setSent(true);
      onAnswer(label);

      return;
    }

    setPicked((current) => current.includes(label) ? current.filter((value) => value !== label) : [...current, label]);
  };

  return (
    <WhiteboardCard
      kind="choices"
      heading={item.question.length > 0 ? item.question : null}
      meta={skipped ? t("whiteboard.skipped") : t(item.multiple ? "whiteboard.pickSeveral" : "whiteboard.pickOne")}
      order={order}
      className={className}
    >
      <div className="@container">
        <div className={cn("flex flex-wrap justify-center gap-2 p-3 [--choice-columns:1]", CHOICE_COLUMNS[item.options.length])} role="group" aria-label={item.question}>
          {item.options.map((option, index) => {
            const chosen = picked.includes(option.label);

            return (
              <button
                key={option.label}
                type="button"
                disabled={locked && !chosen}
                aria-pressed={chosen}
                onClick={() => choose(option.label)}
                className={cn(
                  // An answer is pressed, not read off: a drag across it does not select it (Copy all text has it).
                  "droppy-whiteboard-card group/choice flex min-h-12 select-none shrink-0 grow-0 basis-[calc((100%_-_(var(--choice-columns)_-_1)_*_0.5rem)_/_var(--choice-columns))] flex-col items-start gap-1 rounded-lg border bg-background px-3.5 py-2.5 text-left outline-none transition-[background-color,border-color,transform,box-shadow] duration-200",
                  "hover:-translate-y-0.5 hover:border-foreground/30 hover:shadow-sm focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-45",
                  chosen && "border-foreground/60 bg-accent",
                )}
                style={{ animationDelay: `${order * 90 + 80 + index * 60}ms` }}
              >
                {option.svg !== undefined && (
                  <DrawingFrame svg={option.svg} fit="contain" whiteboardFrame={whiteboardFrame} className="-mx-3.5 -mt-2.5 mb-1.5 aspect-[16/10] w-[calc(100%+1.75rem)] rounded-t-lg" />
                )}
                {option.svg === undefined && option.image !== undefined && (
                  <PictureFrame
                    url={option.image}
                    fit="cover"
                    alt={option.label}
                    whiteboardFrame={whiteboardFrame}
                    className="-mx-3.5 -mt-2.5 mb-1.5 aspect-[16/10] w-[calc(100%+1.75rem)] rounded-t-lg"
                  />
                )}
                <span className="flex w-full items-center gap-2 text-sm font-medium">
                  <span className="min-w-0 flex-1">
                    <InlineMarkdown text={option.label} />
                  </span>
                  {chosen && <Check aria-hidden="true" className="size-4 shrink-0 duration-200 animate-in zoom-in-50" />}
                </span>
                {option.description !== undefined && (
                  <span className="text-xs text-muted-foreground">
                    <InlineMarkdown text={option.description} />
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>
      {item.multiple && (
        <div className="flex shrink-0 justify-end border-t px-3 py-2">
          <Button
            type="button"
            size="sm"
            disabled={locked || picked.length === 0}
            onClick={() => {
              setSent(true);
              onAnswer(picked.join(", "));
            }}
          >
            {t("whiteboard.sendChoices")}
          </Button>
        </div>
      )}
    </WhiteboardCard>
  );
}

export function MarkdownCard({ item, order, className }: {
  readonly item: Extract<WhiteboardItem, { kind: "markdown" }>;
  readonly order: number;
  readonly className?: string;
})
{
  return (
    <WhiteboardCard kind="markdown" heading={item.title} order={order} className={className} copyable={(card) => BlockText.of(card, item.markdown)}>
      <div className="flex-1">
        <MarkdownText text={item.markdown} className="px-5 py-4 text-sm leading-relaxed" />
      </div>
    </WhiteboardCard>
  );
}

/** Sandboxed to an opaque origin: its scripts cannot reach Droppy's storage or IPC. */
export function FrameCard({ item, order, whiteboardFrame, className }: {
  readonly item: Extract<WhiteboardItem, { kind: "html" }>;
  readonly order: number;
  readonly whiteboardFrame: (html: string) => Promise<string>;
  readonly className?: string;
})
{
  const { t } = useTranslation("voice");
  const [url, setUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [height, setHeight] = useState<number | null>(null);
  const frameRef = useRef<HTMLIFrameElement | null>(null);
  const growthsRef = useRef(0);
  const overshootRef = useRef<number | null>(null);
  /** What the frame offered to copy on its last right click, until the menu opening there reads it. */
  const menuTextRef = useRef<CopyableText | null>(null);
  const document = FrameMenuProbe.inject(FrameHeightProbe.inject(item.html));

  // A right click in the frame comes as its report: the card's menu opens there with the frame's text.
  useEffect(() => {
    const onMessage = (event: MessageEvent): void => {
      const frame = frameRef.current;
      const request = FrameMenuProbe.read(event.data);

      if (frame === null || request === null || event.source !== frame.contentWindow) {
        return;
      }

      const box = frame.getBoundingClientRect();

      menuTextRef.current = { picked: request.picked, whole: request.whole };
      frame.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true, clientX: box.left + request.x, clientY: box.top + request.y }));
    };

    window.addEventListener("message", onMessage);

    return () => window.removeEventListener("message", onMessage);
  }, []);

  const copyable = (card: HTMLElement): CopyableText => {
    const fromFrame = menuTextRef.current;

    menuTextRef.current = null;

    return fromFrame ?? BlockText.of(card, null);
  };

  // The card grows to the frame's reported height instead of scrolling inside.
  useEffect(() => {
    growthsRef.current = 0;
    overshootRef.current = null;

    const onMessage = (event: MessageEvent): void => {
      const frame = frameRef.current;
      const reported = FrameHeightProbe.read(event.data);

      if (frame === null || reported === null || event.source !== frame.contentWindow) {
        return;
      }

      const next = FrameHeightProbe.next(frame.clientHeight, reported, growthsRef.current, overshootRef.current);

      if (next !== null) {
        growthsRef.current += 1;
        overshootRef.current = reported - frame.clientHeight;
        setHeight(next);
      }
    };

    window.addEventListener("message", onMessage);

    return () => window.removeEventListener("message", onMessage);
  }, [document]);

  useEffect(() => {
    if (!item.ready) {
      return;
    }

    let cancelled = false;

    whiteboardFrame(document).then((staged) => !cancelled && setUrl(staged), () => !cancelled && setFailed(true));

    return () => {
      cancelled = true;
    };
  }, [document, item.ready, whiteboardFrame]);

  return (
    <WhiteboardCard kind="html" heading={item.title} order={order} className={className} copyable={copyable}>
      <div className="relative min-h-[clamp(12rem,32vh,24rem)] flex-1 bg-background" style={height === null ? undefined : { minHeight: height }}>
        {url === null && !failed && <div className="absolute inset-0 animate-pulse bg-muted/40" aria-hidden="true" />}
        {failed && <p className="p-4 text-sm text-muted-foreground">{t("whiteboard.frameFailed")}</p>}
        {url !== null && (
          <iframe
            ref={frameRef}
            title={item.title ?? t("whiteboard.interactive")}
            src={url}
            sandbox="allow-scripts allow-popups allow-forms"
            referrerPolicy="no-referrer"
            className="absolute inset-0 size-full border-0 duration-500 animate-in fade-in-0"
          />
        )}
      </div>
    </WhiteboardCard>
  );
}

/** Without a link, or when it fails, the picture is found by the agent's words (or the label). */
export function ImageCard({ item, order, whiteboardFrame, className }: {
  readonly item: Extract<WhiteboardItem, { kind: "image" }>;
  readonly order: number;
  readonly whiteboardFrame: (html: string) => Promise<string>;
  readonly className?: string;
})
{
  return (
    <WhiteboardCard kind="image" heading={item.caption ?? item.title} order={order} className={className} copyable={pictureText}>
      <Enlargeable picture={{ kind: "picture", url: item.url, query: item.query ?? item.title ?? item.caption }} label={item.caption ?? item.title} whiteboardFrame={whiteboardFrame}>
        <PictureFrame
          url={item.url}
          query={item.query ?? item.title ?? item.caption}
          fit="contain"
          alt={item.caption ?? item.title ?? ""}
          whiteboardFrame={whiteboardFrame}
          className="size-full"
        />
      </Enlargeable>
    </WhiteboardCard>
  );
}

export function DrawingCard({ item, order, whiteboardFrame, className }: {
  readonly item: Extract<WhiteboardItem, { kind: "svg" }>;
  readonly order: number;
  readonly whiteboardFrame: (html: string) => Promise<string>;
  readonly className?: string;
})
{
  if (!item.ready) {
    return (
      <WhiteboardCard kind="svg" heading={item.title} order={order} className={className}>
        <div className="min-h-[clamp(12rem,32vh,24rem)] flex-1 animate-pulse bg-muted/40" aria-hidden="true" />
      </WhiteboardCard>
    );
  }

  return (
    <WhiteboardCard kind="svg" heading={item.title} order={order} className={className} copyable={pictureText}>
      <Enlargeable picture={{ kind: "drawing", svg: item.svg }} label={item.title} whiteboardFrame={whiteboardFrame}>
        <DrawingFrame svg={item.svg} fit="contain" place="top" whiteboardFrame={whiteboardFrame} className="size-full" />
      </Enlargeable>
    </WhiteboardCard>
  );
}

function pictureText(card: HTMLElement): CopyableText
{
  return BlockText.of(card, null);
}

function Enlargeable({ picture, label, whiteboardFrame, children }: {
  readonly picture: ViewedPicture;
  readonly label: string | null;
  readonly whiteboardFrame: (html: string) => Promise<string>;
  readonly children: ReactNode;
})
{
  const { t } = useTranslation("voice");
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        className="relative min-h-[clamp(12rem,32vh,24rem)] w-full flex-1 cursor-zoom-in outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
        aria-label={t("whiteboard.enlarge")}
        onClick={() => setOpen(true)}
      >
        <span className="absolute inset-0">{children}</span>
      </button>
      <PictureViewer picture={picture} label={label} open={open} onOpenChange={setOpen} whiteboardFrame={whiteboardFrame} />
    </>
  );
}
