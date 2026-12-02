import { Command } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";

import { HOTKEY_PREFERENCES } from "@/Application/Preferences/Config/LauncherPreferenceConfig";
import type { LauncherPreference } from "@/Application/Preferences/Interfaces/LauncherPreference";
import type { LauncherTrigger } from "@/Application/Preferences/Interfaces/LauncherTrigger";
import { PageSection } from "@/Views/Components/App/PageSection";
import { SettingRow } from "@/Views/Components/App/SettingRow";
import { ShortcutRecorder } from "@/Views/Components/Launcher/ShortcutRecorder";
import { Button } from "@/Views/Components/Ui/button";

export function HotkeysSection({ launcher, clash, onChange }: {
  readonly launcher: LauncherPreference;
  /** Whom an owner's change would also set off (its name), or null. */
  readonly clash: (owner: string) => (patch: Partial<LauncherTrigger>) => string | null;
  readonly onChange: (patch: Partial<LauncherPreference>) => void;
})
{
  const { t } = useTranslation("voice");
  const [refused, setRefused] = useState<{ readonly hotkey: string; readonly name: string } | null>(null);

  return (
    <PageSection icon={Command} title={t("summon.hotkeysTitle")}>
      {HOTKEY_PREFERENCES.map(({ hotkey, setting }) => {
        const keys = launcher[setting];
        const labelId = `summon-hotkey-${hotkey}-label`;

        return (
          <SettingRow
            key={hotkey}
            label={t(`summon.hotkeys.${hotkey}`)}
            description={t(`summon.hotkeyHints.${hotkey}`)}
            labelId={labelId}
            testId={`summon-hotkey-${hotkey}`}
            extra={refused?.hotkey === hotkey && <p className="text-xs text-destructive" role="status">{t("shortcuts.taken", { name: refused.name })}</p>}
          >
            <ShortcutRecorder
              value={keys}
              caption={keys.length === 0 ? t("summon.noShortcut") : undefined}
              labelId={labelId}
              onChange={(next) => {
                const name = clash(`hotkey:${hotkey}`)({ shortcut: next });

                setRefused(name === null ? null : { hotkey, name });

                if (name === null) {
                  onChange({ [setting]: next });
                }
              }}
            />
            <Button type="button" variant="ghost" size="sm" disabled={keys.length === 0} onClick={() => onChange({ [setting]: "" })}>
              {t("summon.clearShortcut")}
            </Button>
          </SettingRow>
        );
      })}
    </PageSection>
  );
}
