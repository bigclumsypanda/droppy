import { useEffect, useMemo } from "react";

import { AgentLibraryStore } from "@/Application/AgentLibrary/Models/AgentLibraryStore";
import { ExperimentalFeatureStore } from "@/Application/Preferences/Models/ExperimentalFeatureStore";
import { ProjectLibraryService } from "@/Application/Projects/Library/Models/ProjectLibraryService";
import { APP_UPDATE_CONFIG } from "@/Application/Updates/Config/AppUpdateConfig";
import { AppUpdateService } from "@/Application/Updates/Models/AppUpdateService";
import { AppConfigLoader } from "@/Views/Config/AppConfig/Models/AppConfigLoader";
import { AppShell } from "@/Views/Layouts/AppShell";
import { type AppBootstrapProps } from "@/Views/Layouts/Bootstrap/Interfaces/AppBootstrapProps";
import { StartupGate } from "@/Views/Layouts/StartupGate";
import { ExperimentalFeaturesProvider } from "@/Views/Providers/Experimental/experimental-features-provider";
import { InterfaceScaleProvider } from "@/Views/Providers/InterfaceScale/interface-scale-provider";
import { NotificationsProvider } from "@/Views/Providers/Notifications/notifications-provider";
import { PersistenceProvider } from "@/Views/Providers/Persistence/persistence-provider";
import { PreferencesProvider } from "@/Views/Providers/Preferences/preferences-provider";
import { ThemeProvider } from "@/Views/Providers/Theme/theme-provider";
import { AppUpdatesProvider } from "@/Views/Providers/Updates/app-updates-provider";

export function AppBootstrap({
  env,
  bridge,
  persistence,
  preferences,
  piRuntime,
  mcpServices,
  web,
  initialThemeMode,
  initialColorSet,
  initialInterfaceScale,
}: AppBootstrapProps)
{
  const config = AppConfigLoader.load(env);
  const experiments = useMemo(() => new ExperimentalFeatureStore(preferences), [preferences]);
  const updates = useMemo(() => new AppUpdateService({ port: bridge, preferences, configured: APP_UPDATE_CONFIG.configured }), [bridge, preferences]);
  const projects = useMemo(() => new ProjectLibraryService(persistence.projects), [persistence]);
  const agentLibrary = useMemo(() => new AgentLibraryStore(persistence.agentLibrary), [persistence]);

  useEffect(() => {
    document.title = config.appName;
  }, [config.appName]);

  return (
    <PreferencesProvider preferences={preferences}>
      <ExperimentalFeaturesProvider store={experiments}>
        <ThemeProvider preferences={preferences} initialMode={initialThemeMode} {...(initialColorSet === undefined ? {} : { initialColorSet })}>
          <InterfaceScaleProvider bridge={bridge} preferences={preferences} initialScale={initialInterfaceScale}>
            <NotificationsProvider>
              <StartupGate bridge={bridge}>
                <PersistenceProvider persistence={persistence}>
                  <AppUpdatesProvider browser={bridge} service={updates}>
                    <AppShell
                      bridge={bridge}
                      projects={projects}
                      agentLibrary={agentLibrary}
                      piRuntime={piRuntime}
                      mcpServices={mcpServices}
                      web={web}
                    />
                  </AppUpdatesProvider>
                </PersistenceProvider>
              </StartupGate>
            </NotificationsProvider>
          </InterfaceScaleProvider>
        </ThemeProvider>
      </ExperimentalFeaturesProvider>
    </PreferencesProvider>
  );
}
