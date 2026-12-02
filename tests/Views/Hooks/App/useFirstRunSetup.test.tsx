// @vitest-environment jsdom
import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it } from "vitest";

import { DatabaseServiceFactory } from "@/Application/Persistence/Database/DatabaseServiceFactory";
import { FIRST_RUN_SETUP_VERSION } from "@/Application/Preferences/Config/OnboardingPreferenceConfig";
import type { PreferencesService } from "@/Application/Preferences/Interfaces/PreferencesService";
import { PreferencesServiceFactory } from "@/Application/Preferences/Models/PreferencesServiceFactory";
import { MockNativeBridge } from "@/Infrastructure/Native/Mock/Models/MockNativeBridge";
import { useFirstRunSetup } from "@/Views/Hooks/App/useFirstRunSetup";
import { PreferencesProvider } from "@/Views/Providers/Preferences/preferences-provider";

async function readyPreferences(): Promise<PreferencesService>
{
  const persistence = DatabaseServiceFactory.create(new MockNativeBridge());
  await persistence.init();

  return PreferencesServiceFactory.create(persistence.preferences);
}

function mount(preferences: PreferencesService)
{
  return renderHook(() => useFirstRunSetup(), {
    wrapper: ({ children }: { readonly children: ReactNode }) => <PreferencesProvider preferences={preferences}>{children}</PreferencesProvider>,
  });
}

describe("useFirstRunSetup", () => {
  it("shows the setup once: finished, it stays finished and the welcome tour's record is kept", async () => {
    const preferences = await readyPreferences();
    await preferences.setOnboarding({ welcomeTour: 2 });
    const first = mount(preferences);

    expect(first.result.current.state).toBe("unknown");
    await waitFor(() => expect(first.result.current.state).toBe("open"));

    act(() => first.result.current.finish());

    expect(first.result.current.state).toBe("done");
    await waitFor(async () => expect(await preferences.getOnboarding()).toEqual({ welcomeTour: 2, setup: FIRST_RUN_SETUP_VERSION }));
    first.unmount();

    const again = mount(preferences);

    await waitFor(() => expect(again.result.current.state).toBe("done"));
  });

  it("opens again on request without forgetting it was finished", async () => {
    const preferences = await readyPreferences();
    await preferences.setOnboarding({ welcomeTour: 0, setup: FIRST_RUN_SETUP_VERSION });
    const view = mount(preferences);

    await waitFor(() => expect(view.result.current.state).toBe("done"));
    act(() => view.result.current.reopen());

    expect(view.result.current.state).toBe("open");
    expect((await preferences.getOnboarding()).setup).toBe(FIRST_RUN_SETUP_VERSION);
  });
});
