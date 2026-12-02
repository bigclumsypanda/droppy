import { AlertCircle, LoaderCircle } from "lucide-react";
import { useTranslation } from "react-i18next";

import { Progress } from "@/Views/Components/Ui/progress";
import type { ShownModelLoad } from "@/Views/Models/Voice/Interfaces/ShownModelLoad";

const STEPS = new Set(["starting", "weights", "warming"]);
const RUNNING_BAR = "droppy-load-indeterminate h-1 w-full overflow-hidden rounded-full bg-primary/15";

/** Without a share (an engine that does not tell) the bar runs without an end. */
export function ModelLoadLine({ shown, share, className }: { readonly shown: ShownModelLoad; readonly share: number | null; readonly className?: string })
{
  const { t } = useTranslation("voice");
  const { load } = shown;
  const name = load.title.split(" (")[0] ?? load.title;
  const percent = share === null ? null : Math.round(share * 100);
  const step = load.step !== null && STEPS.has(load.step) ? t(`load.step.${load.step}`) : t("load.step.loading");

  if (load.state === "failed") {
    return (
      <p role="alert" className={`flex min-w-0 items-center gap-1.5 text-xs font-medium text-destructive ${className ?? ""}`}>
        <AlertCircle aria-hidden="true" className="size-3.5 shrink-0" />
        <span className="truncate">{t("load.failed", { name, reason: load.step ?? "" })}</span>
      </p>
    );
  }

  const label = load.state === "ready" ? t("load.ready", { name }) : t(load.kind === "voice" ? "load.voice" : "load.recognizer", { name });

  const bar = percent === null ? <div aria-hidden="true" className={RUNNING_BAR} /> : <Progress aria-label={label} value={percent} className="h-1 bg-primary/15" />;

  return (
    <div className={`flex min-w-0 flex-col gap-1 duration-300 animate-in fade-in-0 ${className ?? ""}`} data-testid="model-load" aria-live="polite">
      {/* The column is narrow: the model's name shows, the whole sentence is its title and what is read out. */}
      <p className="flex min-w-0 items-center gap-1.5 text-xs font-medium text-muted-foreground" title={label}>
        {load.state === "loading" && <LoaderCircle aria-hidden="true" className="size-3.5 shrink-0 animate-spin motion-reduce:animate-none" />}
        <span className="sr-only">{label}</span>
        <span aria-hidden="true" className="truncate">{load.state === "ready" ? label : name}</span>
        {load.state === "loading" && <span className="shrink-0 text-muted-foreground/70">· {step}</span>}
        {percent !== null && <span className="shrink-0 tabular-nums text-muted-foreground/70">{percent}%</span>}
      </p>
      {bar}
    </div>
  );
}
