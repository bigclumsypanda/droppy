import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { DatabaseServiceFactory } from "@/Application/Persistence/Database/DatabaseServiceFactory";
import { PreferencesServiceFactory } from "@/Application/Preferences/Models/PreferencesServiceFactory";
import { AppUpdateService } from "@/Application/Updates/Models/AppUpdateService";
import { MockNativeBridge } from "@/Infrastructure/Native/Mock/Models/MockNativeBridge";
import { AboutUpdatesSection } from "@/Views/Containers/About/AboutUpdatesSection";
import { AppUpdatesProvider } from "@/Views/Providers/Updates/app-updates-provider";
import { I18nInitializer } from "@/Views/Translations";
import { renderWithNotifications } from "@test/render-with-notifications";

describe("AboutUpdatesSection", () => {
  it("says updates are not configured in a build without a signing key, with nothing to check or switch", async () => {
    await I18nInitializer.apply("en");
    const bridge = new MockNativeBridge();
    const persistence = DatabaseServiceFactory.create(new MockNativeBridge());

    await persistence.init();

    const service = new AppUpdateService({ port: bridge, preferences: PreferencesServiceFactory.create(persistence.preferences), configured: false });

    renderWithNotifications(
      <AppUpdatesProvider browser={bridge} service={service}>
        <AboutUpdatesSection appVersion="0.1.0" browser={bridge} />
      </AppUpdatesProvider>,
    );

    expect(screen.getByTestId("about-updates")).toHaveTextContent("Updates are not configured");
    expect(screen.queryByRole("button", { name: "Check for updates" })).not.toBeInTheDocument();
    expect(screen.queryByTestId("about-updates-automatic")).not.toBeInTheDocument();
  });
});
