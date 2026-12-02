import { Camera, Trash2 } from "lucide-react";
import { useTranslation } from "react-i18next";

import { PROMPT_SHORTCUT_LIMITS } from "@/Application/Preferences/Config/LauncherPreferenceConfig";
import type { LauncherTrigger } from "@/Application/Preferences/Interfaces/LauncherTrigger";
import type { PromptShortcut } from "@/Application/Preferences/Interfaces/PromptShortcut";
import { TriggerFields } from "@/Views/Components/Launcher/TriggerFields";
import { Button } from "@/Views/Components/Ui/button";
import { Checkbox } from "@/Views/Components/Ui/checkbox";
import { Switch } from "@/Views/Components/Ui/switch";
import { Textarea } from "@/Views/Components/Ui/textarea";
import { cn } from "@/Views/Lib/Cn/cn";

const PROMPT_MODES = ["knock", "shortcut"] as const;

/** The prompt's text, and beside it how it goes. */
export function PromptShortcutCard({ prompt, clash, onChange, onRemove }: {
  readonly prompt: PromptShortcut;
  readonly clash: (patch: Partial<LauncherTrigger>) => string | null;
  readonly onChange: (patch: Partial<PromptShortcut>) => void;
  readonly onRemove: () => void;
})
{
  const { t } = useTranslation("voice");
  const screenshotId = `prompt-${prompt.id}-screenshot`;

  return (
    <div className="flex min-w-0 items-start gap-3 rounded-lg border p-3" data-testid="prompt-shortcut">
      <Switch className="mt-2" checked={prompt.enabled} aria-label={t("shortcuts.enabled")} title={t("shortcuts.enabled")} onCheckedChange={(enabled) => onChange({ enabled })} />
      <div className={cn("flex min-w-0 flex-1 flex-wrap items-stretch gap-4", !prompt.enabled && "opacity-50")}>
        <Textarea
          className="min-h-28 min-w-64 flex-1 resize-y"
          value={prompt.prompt}
          maxLength={PROMPT_SHORTCUT_LIMITS.promptChars}
          placeholder={t("shortcuts.promptPlaceholder")}
          aria-label={t("shortcuts.prompt")}
          onChange={(event) => onChange({ prompt: event.target.value })}
        />
        <div className="flex flex-col gap-3">
          <TriggerFields value={prompt} onChange={onChange} clash={clash} modes={PROMPT_MODES} testId={`prompt-${prompt.id}`} />
          <label className="flex cursor-pointer items-center justify-end gap-2 text-sm" htmlFor={screenshotId}>
            <Camera aria-hidden="true" className="size-4 text-muted-foreground" />
            {t("shortcuts.screenshot")}
            <Checkbox id={screenshotId} checked={prompt.screenshot} onCheckedChange={(checked) => onChange({ screenshot: checked === true })} />
          </label>
        </div>
      </div>
      <Button type="button" variant="ghost" size="icon" className="size-8" aria-label={t("shortcuts.remove")} title={t("shortcuts.remove")} onClick={onRemove}>
        <Trash2 aria-hidden="true" className="size-4" />
      </Button>
    </div>
  );
}
