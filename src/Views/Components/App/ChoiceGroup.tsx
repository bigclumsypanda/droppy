import type { LucideIcon } from "lucide-react";
import { RadioGroup as RadioGroupPrimitive } from "radix-ui";
import { useRef, useState } from "react";

import { useElementWidth } from "@/Views/Hooks/App/useElementWidth";
import { cn } from "@/Views/Lib/Cn/cn";
import { ChoiceColumns } from "@/Views/Models/App/ChoiceColumns";
import { CHOICE_TILE_SIZES } from "@/Views/Models/App/Config/ChoiceTileSizes";
import type { ChoiceGroupProps } from "@/Views/Models/App/Interfaces/ChoiceGroupProps";

/**
 * A choice with every answer in sight, as radio buttons are, each a sign and a word or two. Arrow keys move between
 * them. Tiles fill rows as evenly as the width allows (`ChoiceColumns`) and never grow past their widest; a list suits
 * long names.
 */
export function ChoiceGroup<Value extends string>({ label, options, value, onChange, layout = "tiles", size = "default", disabled = false, testId }: ChoiceGroupProps<Value>)
{
  const compact = size === "compact";
  const tiles = layout === "tiles";
  const root = useRef<HTMLDivElement | null>(null);
  const width = useElementWidth(root);
  const sizes = CHOICE_TILE_SIZES[size];
  // Read once, not on every render: a changed interface scale only miscounts the columns until the page is shown again.
  const [rem] = useState(() => (typeof document === "undefined" ? 16 : Number.parseFloat(getComputedStyle(document.documentElement).fontSize) || 16));
  const columns = width === null ? null : ChoiceColumns.of(width / rem, options.length, sizes);

  return (
    <RadioGroupPrimitive.Root
      ref={root}
      aria-label={label}
      value={value}
      disabled={disabled}
      onValueChange={(next) => {
        const picked = options.find((option) => option.value === next);

        if (picked !== undefined) {
          onChange(picked.value);
        }
      }}
      className={cn("grid w-full min-w-0", tiles && (compact ? "gap-1" : "gap-1.5"), !tiles && (compact ? "gap-0.5" : "gap-1"))}
      // Set through the CSSOM, as the release CSP wants; until the width is known the tiles wrap at their narrowest.
      style={tiles ? { gridTemplateColumns: columns === null ? `repeat(auto-fill, minmax(${sizes.min}rem, 1fr))` : `repeat(${columns}, minmax(0, ${sizes.max}rem))` } : undefined}
      data-testid={testId}
    >
      {options.map((option) => (
        <RadioGroupPrimitive.Item
          key={option.value}
          value={option.value}
          disabled={option.disabled}
          title={option.title ?? option.label}
          className={cn(
            "group/choice flex min-w-0 items-center rounded-md border border-transparent bg-muted/35 text-muted-foreground outline-none transition-[background-color,border-color,color] duration-150 hover:bg-accent/60 hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-45 data-[state=checked]:border-primary/55 data-[state=checked]:bg-primary/8 data-[state=checked]:text-foreground motion-reduce:transition-none",
            tiles && !compact && "h-16 flex-col justify-center gap-1.5 px-1.5 text-center text-xs",
            tiles && compact && "h-7 gap-1.5 px-2 text-xs",
            !tiles && (compact ? "h-7 gap-2 px-2 text-xs" : "h-9 gap-2.5 px-2.5 text-sm"),
          )}
          data-testid={testId === undefined ? undefined : `${testId}-${option.value}`}
        >
          <ChoiceSign icon={option.icon} compact={compact} />
          <span className={cn("min-w-0 max-w-full truncate", tiles && !compact ? "font-medium" : "flex-1 text-left")}>{option.label}</span>
          {!tiles && option.detail !== undefined && <span className="shrink-0 tabular-nums text-xs text-muted-foreground">{option.detail}</span>}
        </RadioGroupPrimitive.Item>
      ))}
    </RadioGroupPrimitive.Root>
  );
}

function ChoiceSign({ icon, compact }: { readonly icon: LucideIcon | string; readonly compact: boolean })
{
  if (typeof icon !== "string") {
    const Icon = icon;

    return <Icon aria-hidden="true" className={cn("shrink-0 text-muted-foreground group-data-[state=checked]/choice:text-primary", compact ? "size-3.5" : "size-4")} />;
  }

  return (
    <span
      aria-hidden="true"
      className={cn(
        "grid shrink-0 place-items-center rounded-full bg-muted font-semibold uppercase text-muted-foreground group-data-[state=checked]/choice:bg-primary group-data-[state=checked]/choice:text-primary-foreground",
        compact ? "size-4 text-[9px]" : "size-5 text-[10px]",
      )}
    >
      {icon.slice(0, 2)}
    </span>
  );
}
