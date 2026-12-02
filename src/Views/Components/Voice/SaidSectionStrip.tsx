import { type MouseEvent, type PointerEvent, useState } from "react";
import { useTranslation } from "react-i18next";

import { cn } from "@/Views/Lib/Cn/cn";
import type { SaidLine } from "@/Views/Models/Voice/Interfaces/SaidLine";
import { SaidSections } from "@/Views/Models/Voice/SaidSections";
import { SectionWaveform } from "@/Views/Models/Voice/SectionWaveform";

/**
 * Each section's name carries its words, so the strip is read and chosen from the keyboard too. The strip, not each
 * section, follows the pointer: the gaps belong to the nearest section (`SaidSections.nearest`), so crossing them
 * never flickers.
 */
export function SaidSectionStrip({ lines, picked, sounding, disabled, onPick, className }: {
  readonly lines: readonly SaidLine[];
  readonly picked: string | null;
  readonly sounding: string | null;
  /** A turn runs: the sections only show how far it got. */
  readonly disabled: boolean;
  readonly onPick: (key: string) => void;
  readonly className?: string;
})
{
  const { t } = useTranslation("voice");
  const [pointed, setPointed] = useState<string | null>(null);

  const pointedAt = (event: PointerEvent<HTMLDivElement> | MouseEvent<HTMLDivElement>): string | null => {
    const spans = [...event.currentTarget.querySelectorAll<HTMLElement>("[data-section]")].map((section) => {
      const box = section.getBoundingClientRect();

      return { key: section.dataset["section"] ?? "", left: box.left, right: box.right };
    });

    return SaidSections.nearest(spans, event.clientX);
  };

  const pickInGap = (event: MouseEvent<HTMLDivElement>): void => {
    const key = pointedAt(event);

    if (!disabled && event.target === event.currentTarget && key !== null) {
      onPick(key);
    }
  };

  return (
    <div
      role="group"
      aria-label={t("sections.label")}
      className={cn("flex items-center gap-1", !disabled && "cursor-pointer", className)}
      data-testid="said-sections"
      onPointerMove={(event) => setPointed(disabled ? null : pointedAt(event))}
      onPointerLeave={() => setPointed(null)}
      onClick={pickInGap}
    >
      {lines.map((line, index) => {
        const isPicked = line.key === picked;
        const isSounding = line.key === sounding;
        const isPointedAt = line.key === pointed && !disabled;

        return (
          <button
            key={line.key}
            type="button"
            aria-pressed={isPicked}
            aria-label={t("sections.section", { number: index + 1, count: lines.length, text: line.text })}
            disabled={disabled}
            className={cn(
              "flex h-8 min-w-6 items-center rounded-md bg-foreground/[0.04] px-1.5 text-foreground/25 outline-none transition-colors duration-200 focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-default",
              isPointedAt && "bg-foreground/[0.08] text-foreground/45",
              isPicked && !disabled && "bg-primary/10 text-primary/80",
              isPicked && isPointedAt && "bg-primary/15 text-primary",
              isSounding && "bg-primary/15 text-primary motion-safe:animate-pulse",
            )}
            style={{ flexGrow: SaidSections.weight(line), flexBasis: 0 }}
            data-section={line.key}
            data-sounding={isSounding ? "" : undefined}
            onClick={() => onPick(line.key)}
          >
            <SectionWave line={line} />
          </button>
        );
      })}
    </div>
  );
}

function SectionWave({ line }: { readonly line: SaidLine })
{
  const bars = SectionWaveform.of(line);

  return (
    <svg aria-hidden="true" viewBox={`0 0 ${bars.length * 2} 20`} preserveAspectRatio="none" className="h-5 w-full fill-current">
      {bars.map((height, index) => <rect key={index} x={index * 2 + 0.4} y={10 - height * 9} width={1.2} height={height * 18} rx={0.6} />)}
    </svg>
  );
}
