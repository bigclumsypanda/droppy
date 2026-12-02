import { Settings } from "lucide-react";
import { useTranslation } from "react-i18next";

import type { StartupPort } from "@/Application/Ports/Interfaces/StartupPort";
import { WorkspacePage } from "@/Views/Components/Workspace/Page/WorkspacePage";
import { InterfaceSettingsSection } from "@/Views/Containers/Settings/InterfaceSettingsSection";
import { SetupAgainSection } from "@/Views/Containers/Settings/SetupAgainSection";
import { StartupSettingsSection } from "@/Views/Containers/Settings/StartupSettingsSection";

export function SettingsPage({ startup, onRunSetup }: { readonly startup: StartupPort; readonly onRunSetup: () => void })
{
  const { t } = useTranslation("home");

  return (
    <WorkspacePage
      layout="sections"
      header={{ title: t("shell.pages.settings.title"), description: t("shell.pages.settings.description"), icon: Settings }}
      testId="settings-panel"
    >
      <InterfaceSettingsSection />
      <StartupSettingsSection startup={startup} />
      <SetupAgainSection onRun={onRunSetup} />
    </WorkspacePage>
  );
}
