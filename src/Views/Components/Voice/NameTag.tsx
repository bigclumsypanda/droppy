import type { CSSProperties } from "react";
import { useTranslation } from "react-i18next";

import type { CompanionBubble } from "@/Application/Preferences/Types/CompanionBubble";
import { cn } from "@/Views/Lib/Cn/cn";

/**
 * Fixed size: a long name is cut with an ellipsis (whole in its tooltip), and the bar keeps its place while the
 * context is not known yet.
 */
export function NameTag({ model, context, look, opacity = 1, className }: {
  /** Nothing is drawn without one. */
  readonly model: string | null;
  /** 0..1; `null` while it is not known. */
  readonly context: number | null;
  readonly look: CompanionBubble;
  readonly opacity?: number;
  readonly className?: string;
})
{
  const { t } = useTranslation("voice");
  const name = model?.trim() ?? "";

  if (name === "") {
    return null;
  }

  const load = context === null || Number.isNaN(context) ? null : Math.min(1, Math.max(0, context));
  const percent = load === null ? null : Math.round(load * 100);

  return (
    <div
      className={cn("droppy-name-tag", `droppy-name-tag-${look}`, className)}
      data-tone={load === null ? undefined : toneOf(load)}
      style={{ "--name-tag-opacity": opacity } as CSSProperties}
      data-testid="model-name-tag"
    >
      <span className="droppy-name-tag-name" title={name} data-testid="model-name-tag-name">{name}</span>
      {percent === null ? <span className="droppy-name-tag-track" aria-hidden="true" data-testid="model-name-tag-track" /> : (
        <span
          className="droppy-name-tag-track"
          role="meter"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={percent}
          aria-valuetext={t("nameTag.contextValue", { percent })}
          aria-label={t("nameTag.context")}
          data-testid="model-name-tag-track"
        >
          <span className="droppy-name-tag-fill" style={{ "--name-tag-fill": `${percent}%` } as CSSProperties} data-testid="model-name-tag-fill" />
        </span>
      )}
    </div>
  );
}

function toneOf(load: number): "calm" | "warm" | "full"
{
  if (load >= 0.9) {
    return "full";
  }

  return load >= 0.7 ? "warm" : "calm";
}
