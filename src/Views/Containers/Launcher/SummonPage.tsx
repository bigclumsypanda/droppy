import { Eye, Hand, Keyboard, Layers } from "lucide-react";
import { useSyncExternalStore } from "react";
import { useTranslation } from "react-i18next";

import type { LauncherPort } from "@/Application/Ports/Interfaces/LauncherPort";
import { OBSERVER_SECONDS } from "@/Application/Preferences/Config/LauncherPreferenceConfig";
import type { LauncherPreference } from "@/Application/Preferences/Interfaces/LauncherPreference";
import { PageSection } from "@/Views/Components/App/PageSection";
import { SettingRow } from "@/Views/Components/App/SettingRow";
import { TriggerFields } from "@/Views/Components/Launcher/TriggerFields";
import { Button } from "@/Views/Components/Ui/button";
import { Slider } from "@/Views/Components/Ui/slider";
import { Switch } from "@/Views/Components/Ui/switch";
import { WorkspacePage } from "@/Views/Components/Workspace/Page/WorkspacePage";

import { useTriggerClash } from "@/Views/Hooks/Launcher/useTriggerClash";
import type { SpeechSettingsStore } from "@/Views/Models/Voice/SpeechSettingsStore";
import { ObserverTuningRows } from "./ObserverTuningRows";

export function SummonPage({ settings, launcher }: { readonly settings: SpeechSettingsStore; readonly launcher: LauncherPort })
{
  const { t } = useTranslation("voice");
  const preference = useSyncExternalStore((listener) => settings.subscribe(listener), () => settings.current);
  const summon = preference.launcher;
  const clash = useTriggerClash(summon);

  const change = (patch: Partial<LauncherPreference>): void => {
    void settings.update({ launcher: { ...summon, ...patch } });
  };

  return (
    <WorkspacePage layout="sections" header={{ title: t("summon.title"), description: t("summon.description"), icon: Hand }} testId="summon-page">
      <PageSection
        icon={Keyboard}
        title={t("summon.launcherTitle")}
        description={t("summon.launcherDescription")}
        actions={
          <Button type="button" variant="outline" size="sm" disabled={summon.summon === "off"} onClick={() => void launcher.toggleLauncher()}>
            {t("summon.tryIt")}
          </Button>
        }
      >
        <SettingRow
          label={t("summon.mode")}
          description={summon.summon === "knock" ? t("summon.knockDescription", { count: summon.knockTimes }) : t(`summon.modeDescription.${summon.summon}`)}
          labelId="summon-mode-label"
        >
          <TriggerFields value={summon} onChange={change} clash={clash("launcher")} testId="summon" />
        </SettingRow>
        <SettingRow label={t("summon.listen")} description={t("summon.listenDescription")} labelId="summon-listen-label" muted={summon.summon === "off"}>
          <Switch aria-labelledby="summon-listen-label" checked={summon.listen} data-testid="summon-listen" onCheckedChange={(listen) => change({ listen })} />
        </SettingRow>
      </PageSection>
      <PageSection icon={Layers} title={t("summon.floatingTitle")} description={t("floating.toggleHint")}>
        <SettingRow label={t("floating.toggle")} labelId="summon-floating-label">
          <Switch aria-labelledby="summon-floating-label" checked={preference.floating} onCheckedChange={(floating) => void settings.update({ floating })} />
        </SettingRow>
        <SettingRow label={t("floating.recorded")} description={t("floating.recordedHint")} labelId="summon-recorded-label">
          <Switch
            aria-labelledby="summon-recorded-label"
            checked={preference.droppyRecorded}
            data-testid="summon-recorded"
            onCheckedChange={(droppyRecorded) => void settings.update({ droppyRecorded })}
          />
        </SettingRow>
      </PageSection>
      <PageSection icon={Eye} title={t("summon.observerTitle")} description={t("summon.observerDescription")}>
        <SettingRow label={t("summon.observerEvery")} description={t("summon.observerEveryDescription", { count: preference.observerSeconds })}>
          <Slider
            aria-label={t("summon.observerEvery")}
            aria-valuetext={t("summon.seconds", { count: preference.observerSeconds })}
            className="w-56 py-1.5"
            data-testid="summon-observer-seconds"
            min={OBSERVER_SECONDS.min}
            max={OBSERVER_SECONDS.max}
            step={OBSERVER_SECONDS.step}
            value={[preference.observerSeconds]}
            onValueChange={([seconds]) => {
              if (seconds !== undefined) {
                void settings.update({ observerSeconds: seconds });
              }
            }}
          />
        </SettingRow>
        <ObserverTuningRows observer={preference.observer} onChange={(patch) => void settings.update({ observer: { ...preference.observer, ...patch } })} />
      </PageSection>
    </WorkspacePage>
  );
}
