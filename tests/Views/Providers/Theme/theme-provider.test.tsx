// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { DatabaseServiceFactory } from "@/Application/Persistence/Database/DatabaseServiceFactory";
import type { PreferencesService } from "@/Application/Preferences/Interfaces/PreferencesService";
import { PreferencesServiceFactory } from "@/Application/Preferences/Models/PreferencesServiceFactory";
import type { ThemeMode } from "@/Application/Preferences/Types/ThemeMode";
import { MockNativeBridge } from "@/Infrastructure/Native/Mock/Models/MockNativeBridge";

import { useTheme } from "@/Views/Providers/Theme/theme-context";
import { ThemeProvider } from "@/Views/Providers/Theme/theme-provider";

interface MatchMediaController
{
  setDark(dark: boolean): void;
}

type MatchMediaListener = (event: { matches: boolean }) => void;

function installMatchMedia(initialDark = false): MatchMediaController
{
  const listeners = new Set<MatchMediaListener>();
  let matches = initialDark;

  const media = {
    matches,
    media: "(prefers-color-scheme: dark)",
    onchange: null,
    addEventListener: (_type: string, listener: EventListenerOrEventListenerObject): void => {
      listeners.add(listener as unknown as MatchMediaListener);
    },
    removeEventListener: (_type: string, listener: EventListenerOrEventListenerObject): void => {
      listeners.delete(listener as unknown as MatchMediaListener);
    },
    dispatchEvent: () => true,
  } as unknown as MediaQueryList;

  window.matchMedia = vi.fn(() => media);

  return {
    setDark(dark: boolean): void
    {
      matches = dark;
      (media as { matches: boolean }).matches = dark;

      for (const listener of [...listeners]) {
        listener({ matches: dark });
      }
    },
  };
}

function ThemeProbe()
{
  const { mode, resolvedTheme, setTheme } = useTheme();

  return (
    <div>
      <span data-testid="mode">{mode}</span>
      <span data-testid="resolved">{resolvedTheme}</span>
      <button type="button" onClick={() => setTheme("light")}>
        light
      </button>
      <button type="button" onClick={() => setTheme("dark")}>
        dark
      </button>
      <button type="button" onClick={() => setTheme("system")}>
        system
      </button>
    </div>
  );
}

async function renderWithPreferences(initialMode: ThemeMode): Promise<{
  preferences: PreferencesService;
  bridge: MockNativeBridge;
}>
{
  const bridge = new MockNativeBridge();
  const persistence = DatabaseServiceFactory.create(bridge);
  const state = await persistence.init();
  expect(state.kind).toBe("ready");
  const preferences = PreferencesServiceFactory.create(persistence.preferences);

  render(
    <ThemeProvider preferences={preferences} initialMode={initialMode}>
      <ThemeProbe />
    </ThemeProvider>,
  );

  return { preferences, bridge };
}

describe("ThemeProvider — system mode follows OS changes", () => {
  it("resolves the OS scheme on mount and applies the dark class", async () => {
    installMatchMedia(true);
    const { preferences } = await renderWithPreferences("system");

    expect(screen.getByTestId("resolved").textContent).toBe("dark");
    expect(document.documentElement.classList.contains("dark")).toBe(true);
    // Mounting applies the theme but must not write anything to persistence.
    expect(await preferences.getStored()).toBeNull();
  });

  it("reacts to a runtime OS color-scheme change while system mode is active", async () => {
    const controller = installMatchMedia(false);
    await renderWithPreferences("system");
    expect(screen.getByTestId("resolved").textContent).toBe("light");

    controller.setDark(true);

    await waitFor(() => {
      expect(screen.getByTestId("resolved").textContent).toBe("dark");
    });

    expect(document.documentElement.classList.contains("dark")).toBe(true);

    controller.setDark(false);

    await waitFor(() => {
      expect(screen.getByTestId("resolved").textContent).toBe("light");
    });

    expect(document.documentElement.classList.contains("dark")).toBe(false);
  });

  it("an explicit override detaches the OS listener until system mode returns", async () => {
    const controller = installMatchMedia(false);
    await renderWithPreferences("system");
    expect(screen.getByTestId("resolved").textContent).toBe("light");

    fireEvent.click(screen.getByRole("button", { name: "dark" }));

    await waitFor(() => {
      expect(screen.getByTestId("resolved").textContent).toBe("dark");
    });

    // Explicit override: OS changes must NOT flip the theme.
    controller.setDark(false);

    await waitFor(() => {
      expect(screen.getByTestId("resolved").textContent).toBe("dark");
    });

    expect(document.documentElement.classList.contains("dark")).toBe(true);

    // Returning to system re-attaches: OS changes are followed again.
    fireEvent.click(screen.getByRole("button", { name: "system" }));

    await waitFor(() => {
      expect(screen.getByTestId("resolved").textContent).toBe("light");
    });

    controller.setDark(true);

    await waitFor(() => {
      expect(screen.getByTestId("resolved").textContent).toBe("dark");
    });
  });
});

describe("ThemeProvider — no document transactions", () => {
  it("theme changes write a preference row and never touch projects", async () => {
    installMatchMedia(false);
    const { bridge } = await renderWithPreferences("system");
    const baseline = bridge.calls.length;

    fireEvent.click(screen.getByRole("button", { name: "dark" }));

    await waitFor(() => {
      expect(document.documentElement.classList.contains("dark")).toBe(true);
    });

    // The only native activity after the click is the preference upsert.
    const callsAfterTheme = bridge.calls.slice(baseline);
    expect(callsAfterTheme).toContain("execute");
    expect(callsAfterTheme).not.toContain("runTransaction");

    // No project was created or changed by a theme switch.
    const projects = await bridge.select("SELECT COUNT(*) AS count FROM projects");
    expect(Number(projects[0]?.["count"])).toBe(0);
    const preferences = await bridge.select("SELECT key, value FROM preferences WHERE key = 'app'");
    expect(preferences).toHaveLength(1);
    expect(String(preferences[0]?.["value"])).toContain('"themeMode":"dark"');
  });
});
