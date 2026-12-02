import { Power } from "lucide-react";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";

import type { StartupPort } from "@/Application/Ports/Interfaces/StartupPort";
import type { StartupSetting } from "@/Application/Ports/Interfaces/StartupSetting";
import { PageSection } from "@/Views/Components/App/PageSection";
import { SettingRow } from "@/Views/Components/App/SettingRow";
import { Switch } from "@/Views/Components/Ui/switch";
import { useNotifications } from "@/Views/Providers/Notifications/notifications-context";

/**
 * The system's own list of programs started at sign-in is the truth: it is read each time the page opens, since the
 * user may change it there.
 */
export function StartupSettingsSection({ startup }: { readonly startup: StartupPort })
{
  const { t } = useTranslation("settings");
  const { notify } = useNotifications();
  const [setting, setSetting] = useState<StartupSetting | null>(null);

  useEffect(() => {
    let live = true;

    const show = (read: StartupSetting): void => {
      if (live) {
        setSetting(read);
      }
    };

    void startup.readStartup().then(show).catch(() => show({ withSystem: false, inBackground: false }));

    return () => {
      live = false;
    };
  }, [startup]);

  const change = (next: StartupSetting): void => {
    setSetting(next);

    void startup.writeStartup(next).then(setSetting).catch((error: unknown) => {
      notify(t("startup.failed", { message: error instanceof Error ? error.message : String(error) }), { tone: "error" });
      void startup.readStartup().then(setSetting).catch(() => undefined);
    });
  };

  const withSystem = setting?.withSystem === true;

  return (
    <PageSection icon={Power} title={t("startup.title")} description={t("startup.description")} testId="settings-startup">
      <SettingRow label={t("startup.withSystem")} description={t("startup.withSystemDescription")} labelId="settings-startup-system">
        <Switch
          aria-labelledby="settings-startup-system"
          checked={withSystem}
          disabled={setting === null}
          data-testid="settings-startup-system"
          onCheckedChange={(checked) => change({ withSystem: checked, inBackground: checked })}
        />
      </SettingRow>
      <SettingRow label={t("startup.inBackground")} description={t("startup.inBackgroundDescription")} labelId="settings-startup-background" muted={!withSystem}>
        <Switch
          aria-labelledby="settings-startup-background"
          checked={withSystem && setting?.inBackground === true}
          disabled={!withSystem}
          data-testid="settings-startup-background"
          onCheckedChange={(checked) => change({ withSystem: true, inBackground: checked })}
        />
      </SettingRow>
    </PageSection>
  );
}
