// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { DatabaseServiceFactory } from "@/Application/Persistence/Database/DatabaseServiceFactory";
import type { PreferencesService } from "@/Application/Preferences/Interfaces/PreferencesService";
import { PreferencesServiceFactory } from "@/Application/Preferences/Models/PreferencesServiceFactory";
import { MockNativeBridge } from "@/Infrastructure/Native/Mock/Models/MockNativeBridge";

import { SettingsPage } from "@/Views/Pages/Settings/SettingsPage";
import { InterfaceScaleProvider } from "@/Views/Providers/InterfaceScale/interface-scale-provider";
import { NotificationsProvider } from "@/Views/Providers/Notifications/notifications-provider";
import { PreferencesProvider } from "@/Views/Providers/Preferences/preferences-provider";
import { ThemeProvider } from "@/Views/Providers/Theme/theme-provider";

async function readyPreferences(): Promise<{
  preferences: PreferencesService;
  bridge: MockNativeBridge;
}>
{
  const bridge = new MockNativeBridge();
  const persistence = DatabaseServiceFactory.create(bridge);
  const state = await persistence.init();
  expect(state.kind).toBe("ready");

  return { preferences: PreferencesServiceFactory.create(persistence.preferences), bridge };
}

function renderPanel(preferences: PreferencesService, bridge: MockNativeBridge): void
{
  render(
    <PreferencesProvider preferences={preferences}>
      <ThemeProvider preferences={preferences} initialMode="system">
        <InterfaceScaleProvider bridge={bridge} preferences={preferences} initialScale={1}>
          <NotificationsProvider>
            <SettingsPage startup={bridge} onRunSetup={() => undefined} />
          </NotificationsProvider>
        </InterfaceScaleProvider>
      </ThemeProvider>
    </PreferencesProvider>,
  );
}

describe("SettingsPage — theme", () => {
  it("applies and persists an explicit theme mode", async () => {
    const { preferences, bridge } = await readyPreferences();
    renderPanel(preferences, bridge);

    expect(await preferences.getThemeMode()).toBe("system");

    fireEvent.click(screen.getByRole("radio", { name: "Dark" }));

    await waitFor(() => {
      expect(document.documentElement.classList.contains("dark")).toBe(true);
    });

    await waitFor(async () => {
      expect(await preferences.getThemeMode()).toBe("dark");
    });

    fireEvent.click(screen.getByRole("radio", { name: "Light" }));

    await waitFor(() => {
      expect(document.documentElement.classList.contains("dark")).toBe(false);
    });

    await waitFor(async () => {
      expect(await preferences.getThemeMode()).toBe("light");
    });
  });

  it("wears and persists the color set a swatch stands for", async () => {
    const { preferences, bridge } = await readyPreferences();
    renderPanel(preferences, bridge);

    expect(await preferences.getColorSet()).toBe("iris");

    fireEvent.click(screen.getByRole("radio", { name: "Sapphire" }));

    await waitFor(() => {
      expect(document.documentElement.dataset["palette"]).toBe("sapphire");
    });

    await waitFor(async () => {
      expect(await preferences.getColorSet()).toBe("sapphire");
    });

    // Picking the worn set again keeps it: a set is always worn.
    fireEvent.click(screen.getByRole("radio", { name: "Sapphire" }));

    expect(document.documentElement.dataset["palette"]).toBe("sapphire");
    expect(screen.getByRole("radio", { name: "Sapphire" })).toHaveAttribute("aria-checked", "true");
  });

  it("zooms the interface as soon as the scale is committed and persists it", async () => {
    const { preferences, bridge } = await readyPreferences();
    renderPanel(preferences, bridge);

    fireEvent.keyDown(screen.getByRole("slider", { name: "Zoom" }), { key: "ArrowRight" });

    expect(bridge.calls).toContain("setWebviewZoom:1.05");
    expect(screen.getByTestId("settings-scale-value")).toHaveTextContent("105%");

    await waitFor(async () => {
      expect(await preferences.getInterfaceScale()).toBe(1.05);
    });
  });
});

describe("SettingsPage — startup", () => {
  it("starts Droppy with the system, then in the background, as the system reads it back", async () => {
    const { preferences, bridge } = await readyPreferences();

    renderPanel(preferences, bridge);

    const system = await screen.findByTestId("settings-startup-system");
    const background = screen.getByTestId("settings-startup-background");

    await waitFor(() => expect(system).not.toBeDisabled());
    expect(background).toBeDisabled();

    fireEvent.click(system);

    await waitFor(async () => expect(await bridge.readStartup()).toEqual({ withSystem: true, inBackground: true }));
    expect(background).toBeEnabled();

    fireEvent.click(background);

    await waitFor(async () => expect(await bridge.readStartup()).toEqual({ withSystem: true, inBackground: false }));

    fireEvent.click(system);

    await waitFor(async () => expect(await bridge.readStartup()).toEqual({ withSystem: false, inBackground: false }));
  });
});
