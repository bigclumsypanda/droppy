import { Check } from "lucide-react";
import { useTranslation } from "react-i18next";

import { cn } from "@/Views/Lib/Cn/cn";

/** A step ahead of one still to finish cannot be opened. */
export function SetupSteps({ steps, current, reachable, onStep }: {
  readonly steps: readonly { readonly id: string; readonly label: string; readonly optional: boolean }[];
  readonly current: number;
  readonly reachable: number;
  readonly onStep: (index: number) => void;
})
{
  const { t } = useTranslation("onboarding");

  return (
    <nav aria-label={t("steps.label")}>
      <ol className="flex items-center gap-1">
        {steps.map((step, index) => {
          const passed = index < current;
          const here = index === current;

          return (
            <li key={step.id} className="flex items-center gap-1">
              {index > 0 && <span aria-hidden="true" className={cn("h-px w-6 bg-border transition-colors", index <= current && "bg-primary/60")} />}
              <button
                type="button"
                disabled={index > reachable}
                aria-current={here ? "step" : undefined}
                onClick={() => onStep(index)}
                className="group flex items-center gap-2 rounded-full py-1 pr-2.5 pl-1 text-sm outline-none transition-colors hover:bg-accent/60 focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-50"
                data-testid={`setup-step-${step.id}`}
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    "flex size-6 items-center justify-center rounded-full border text-xs font-medium tabular-nums transition-colors",
                    here && "border-primary bg-primary text-primary-foreground",
                    passed && "border-primary/60 text-primary",
                  )}
                >
                  {passed ? <Check className="size-3.5" /> : index + 1}
                </span>
                <span className={cn("flex flex-col items-start leading-tight", here ? "font-medium text-foreground" : "text-muted-foreground")}>
                  {step.label}
                  {step.optional && <span className="text-[0.6875rem] font-normal text-muted-foreground">{t("steps.optional")}</span>}
                </span>
                {passed && <span className="sr-only">{t("steps.done")}</span>}
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
