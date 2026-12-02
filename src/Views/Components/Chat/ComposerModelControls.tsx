import { Lock } from "lucide-react";
import { useTranslation } from "react-i18next";

import { COMPOSER_CHIP } from "@/Views/Components/Chat/Config/ComposerChipConfig";
import { Button } from "@/Views/Components/Ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/Views/Components/Ui/popover";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/Views/Components/Ui/select";
import {
  type ModelOption,
  ModelSelectorContent,
  type ModelSelectorEffortOption,
  ModelSelectorList,
  ModelSelectorRoot,
  ModelSelectorSearch,
  ModelSelectorTrigger,
  ModelSelectorValue,
} from "@/Views/Components/Vendor/AssistantUi/model-selector.aui";
import { cn } from "@/Views/Lib/Cn/cn";

/**
 * Once the conversation has started the model is locked: every turn replays it to the same model, so its cache keeps
 * answering fast and the voice stays one voice.
 */
export function ComposerModelControls({ modelOptions, model, effortOptions, effort, locked, onModelChange, onEffortChange, onNewChat }: {
  readonly modelOptions: readonly ModelOption[];
  readonly model: string | undefined;
  readonly effortOptions: readonly ModelSelectorEffortOption[];
  readonly effort: string | undefined;
  readonly locked: boolean;
  readonly onModelChange: (model: string) => void;
  readonly onEffortChange: (effort: string) => void;
  readonly onNewChat: () => void;
})
{
  const { t } = useTranslation("editor");

  if (locked) {
    const modelName = modelOptions.find((option) => option.id === model)?.name ?? "";
    const effortName = effortOptions.find((option) => option.id === effort)?.name ?? null;

    return (
      <Popover>
        <PopoverTrigger
          data-testid="chat-model-locked"
          aria-label={t("chat.modelLocked.label", { model: modelName })}
          className={cn("group flex min-w-0 max-w-72 items-center gap-1.5 outline-none", COMPOSER_CHIP)}
        >
          <Lock aria-hidden="true" className="size-3 shrink-0 opacity-70 transition-transform duration-300 group-hover:-rotate-12" />
          <span className="truncate" data-testid="chat-model-picker">{modelName}</span>
          {effortName !== null && (
            <>
              <span aria-hidden="true" className="h-3 w-px shrink-0 bg-border" />
              <span className="shrink-0" data-testid="chat-reasoning-select">{effortName}</span>
            </>
          )}
        </PopoverTrigger>
        <PopoverContent side="top" align="start" sideOffset={8} className="w-72 rounded-xl p-3.5">
          <p className="text-sm font-medium">{t("chat.modelLocked.title")}</p>
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
            {effortName === null ? t("chat.modelLocked.body", { model: modelName }) : t("chat.modelLocked.bodyWithEffort", { model: modelName, effort: effortName })}
          </p>
          <Button type="button" variant="outline" size="sm" className="mt-3 h-7 text-xs" onClick={onNewChat}>
            {t("chat.modelLocked.newChat")}
          </Button>
        </PopoverContent>
      </Popover>
    );
  }

  return (
    <>
      <span data-testid="chat-model-picker" className="min-w-0 duration-300 animate-in fade-in-0 motion-reduce:animate-none">
        <ModelSelectorRoot models={modelOptions} value={model} onValueChange={onModelChange}>
          <ModelSelectorTrigger variant="ghost" size="sm" className={cn("max-w-64 [&>svg]:size-3.5", COMPOSER_CHIP)}>
            <ModelSelectorValue showEffort={false} />
          </ModelSelectorTrigger>
          <ModelSelectorContent align="start" side="top" searchable>
            <ModelSelectorSearch />
            <ModelSelectorList />
          </ModelSelectorContent>
        </ModelSelectorRoot>
      </span>
      {effortOptions.length > 0 && (
        <Select value={effort ?? ""} onValueChange={onEffortChange}>
          <SelectTrigger
            data-testid="chat-reasoning-select"
            size="sm"
            aria-label={t("chat.reasoningLabel")}
            title={t("chat.reasoningHint")}
            // The field's own fill is switched off in both themes: in the toolbar it is a quiet label until hovered.
            className={cn("w-auto shrink-0 gap-1 focus-visible:border-transparent data-[size=sm]:h-8 data-[size=sm]:py-1 [&>svg]:size-3.5", COMPOSER_CHIP)}
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent position="popper" side="top" align="start" sideOffset={6} className="min-w-40 rounded-xl p-1">
            {effortOptions.map((option) => (
              <SelectItem key={option.id} value={option.id} className="rounded-lg py-2 ps-3 pe-8 text-sm font-medium">
                {option.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}
    </>
  );
}
