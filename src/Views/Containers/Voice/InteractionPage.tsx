import { type LucideIcon, MousePointerClick, Move, Scaling, Vibrate } from "lucide-react";
import { useSyncExternalStore } from "react";
import { useTranslation } from "react-i18next";

import type { InteractionPreference } from "@/Application/Preferences/Interfaces/InteractionPreference";
import { PageSection } from "@/Views/Components/App/PageSection";
import { Switch } from "@/Views/Components/Ui/switch";
import { WorkspacePage } from "@/Views/Components/Workspace/Page/WorkspacePage";
import { cn } from "@/Views/Lib/Cn/cn";
import type { SpeechSettingsStore } from "@/Views/Models/Voice/SpeechSettingsStore";

const DETECTORS: readonly { readonly detector: keyof InteractionPreference; readonly icon: LucideIcon }[] = [
  { detector: "tripleClick", icon: MousePointerClick },
  { detector: "moved", icon: Move },
  { detector: "shaken", icon: Vibrate },
  { detector: "resized", icon: Scaling },
];

/** What the user does to Droppy that Droppy hears of and answers. */
export function InteractionPage({ settings }: { readonly settings: SpeechSettingsStore })
{
  const { t } = useTranslation("voice");
  const interactions = useSyncExternalStore((listener) => settings.subscribe(listener), () => settings.current.interactions);

  return (
    <WorkspacePage layout="sections" header={{ title: t("interaction.title"), description: t("interaction.description"), icon: MousePointerClick }} testId="interaction-page">
      <PageSection icon={MousePointerClick} title={t("interaction.tellTitle")}>
        <div className="flex flex-col gap-2">
          {DETECTORS.map(({ detector, icon: Icon }) => (
            <label
              key={detector}
              className={cn(
                "flex cursor-pointer items-center gap-3 rounded-lg border bg-muted/25 p-3 transition-colors duration-150 hover:bg-accent/40 motion-reduce:transition-none",
                !interactions[detector] && "opacity-70",
              )}
            >
              <span className="grid size-9 shrink-0 place-items-center rounded-md bg-primary/10 text-primary">
                <Icon aria-hidden="true" className="size-4.5" />
              </span>
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="text-sm font-medium" id={`interaction-${detector}-label`}>{t(`interaction.${detector}`)}</span>
                <span className="text-xs text-muted-foreground">{t(`interaction.${detector}Description`)}</span>
              </span>
              <Switch
                aria-labelledby={`interaction-${detector}-label`}
                checked={interactions[detector]}
                data-testid={`interaction-${detector}`}
                onCheckedChange={(on) => void settings.update({ interactions: { ...settings.current.interactions, [detector]: on } })}
              />
            </label>
          ))}
        </div>
      </PageSection>
    </WorkspacePage>
  );
}
