import { useState } from "react";
import { useTranslation } from "react-i18next";

import { KNOCK_KEYS, KNOCK_TIMES, LAUNCHER_SUMMON_MODES } from "@/Application/Preferences/Config/LauncherPreferenceConfig";
import type { LauncherTrigger } from "@/Application/Preferences/Interfaces/LauncherTrigger";
import type { LauncherSummonMode } from "@/Application/Preferences/Types/LauncherSummonMode";
import { RuntimePlatform } from "@/Shared/Lib/Models/RuntimePlatform";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/Views/Components/Ui/select";
import { ToggleGroup, ToggleGroupItem } from "@/Views/Components/Ui/toggle-group";
import { SUMMON_MODE_SIGNS } from "@/Views/Models/Launcher/Config/KnockKeySigns";
import { KnockKeyNames } from "@/Views/Models/Launcher/KnockKeyNames";

import { ShortcutRecorder } from "./ShortcutRecorder";

const KNOCK_TIMES_OFFERED = Array.from({ length: KNOCK_TIMES.max - KNOCK_TIMES.min + 1 }, (_, index) => KNOCK_TIMES.min + index);

/** A knock or a shortcut heard from any program: the launcher's and each prompt shortcut's. */
export function TriggerFields({ value, onChange, clash, modes = LAUNCHER_SUMMON_MODES, testId }: {
  readonly value: LauncherTrigger;
  readonly onChange: (patch: Partial<LauncherTrigger>) => void;
  /** Whom the change would also set off (its name), or null. */
  readonly clash: (patch: Partial<LauncherTrigger>) => string | null;
  readonly modes?: readonly LauncherSummonMode[];
  readonly testId: string;
})
{
  const { t } = useTranslation("voice");
  const [refused, setRefused] = useState<string | null>(null);
  const keys = KNOCK_KEYS.includes(value.knockKey) ? KNOCK_KEYS : [...KNOCK_KEYS, value.knockKey];
  const standing = clash({});
  const message = refused ?? (standing === null ? null : t("shortcuts.taken", { name: standing }));
  const modeSigns = SUMMON_MODE_SIGNS[RuntimePlatform.isMac() ? "mac" : "other"];

  // Switching the mode takes a free key, or drops a taken shortcut, instead of being refused.
  const change = (patch: Partial<LauncherTrigger>): void => {
    let next = patch;

    if (patch.summon === "knock" && clash(patch) !== null) {
      const free = KNOCK_KEYS.find((knockKey) => clash({ summon: "knock", knockKey }) === null);

      next = free === undefined ? patch : { summon: "knock", knockKey: free };
    }

    if (patch.summon === "shortcut" && clash(patch) !== null) {
      next = { summon: "shortcut", shortcut: "" };
    }

    const other = clash(next);

    setRefused(other === null ? null : t("shortcuts.taken", { name: other }));

    if (other === null) {
      onChange(next);
    }
  };

  return (
    <div className="flex w-80 max-w-full flex-col gap-3">
      <ToggleGroup
        aria-label={t("summon.mode")}
        className="w-full"
        data-testid={`${testId}-mode`}
        size="sm"
        type="single"
        value={value.summon}
        variant="outline"
        onValueChange={(next) => {
          const mode = modes.find((known) => known === next);

          if (mode !== undefined) {
            change({ summon: mode });
          }
        }}
      >
        {modes.map((mode) => {
          const Sign = modeSigns[mode];

          return (
            <ToggleGroupItem key={mode} className="h-8 flex-1 gap-1.5 data-[state=on]:text-primary" value={mode} data-testid={`${testId}-mode-${mode}`}>
              <Sign aria-hidden="true" className="size-3.5" />
              {t(`summon.modes.${mode}`)}
            </ToggleGroupItem>
          );
        })}
      </ToggleGroup>
      {value.summon === "knock" && (
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2 gap-y-3">
          <Select value={value.knockKey} onValueChange={(knockKey) => change({ knockKey })}>
            <SelectTrigger size="sm" className="w-full" aria-label={t("summon.knockKey")} data-testid={`${testId}-key`}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {keys.map((key) => {
                const Sign = KnockKeyNames.sign(key);

                return (
                  <SelectItem key={key} value={key} disabled={key !== value.knockKey && clash({ knockKey: key }) !== null}>
                    <Sign aria-hidden="true" />
                    {KnockKeyNames.of(key, t)}
                  </SelectItem>
                );
              })}
            </SelectContent>
          </Select>
          <ShortcutRecorder pick="key" value={value.knockKey} caption={t("summon.anyKey")} className="h-8" onChange={(knockKey) => change({ knockKey })} />
          <span className="text-center text-sm text-muted-foreground">{t("summon.knockTimes")}</span>
          <Select value={String(value.knockTimes)} onValueChange={(times) => onChange({ knockTimes: Number(times) })}>
            <SelectTrigger size="sm" className="w-full" aria-label={t("summon.knockTimes")} data-testid={`${testId}-times`}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {KNOCK_TIMES_OFFERED.map((times) => <SelectItem key={times} value={String(times)}>{t("summon.times", { count: times })}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
      )}
      {value.summon === "shortcut" && (
        <ShortcutRecorder
          value={value.shortcut}
          caption={value.shortcut.length === 0 ? t("summon.noShortcut") : undefined}
          className="h-8 w-full"
          onChange={(shortcut) => change({ shortcut })}
        />
      )}
      {message !== null && <p className="text-xs text-destructive" role="status">{message}</p>}
    </div>
  );
}
