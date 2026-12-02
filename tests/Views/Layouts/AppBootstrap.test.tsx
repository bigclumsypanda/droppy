// @vitest-environment jsdom
import { render, screen, waitFor } from "@testing-library/react";
import { StrictMode } from "react";
import { describe, expect, it, vi } from "vitest";

import { DatabaseServiceFactory } from "@/Application/Persistence/Database/DatabaseServiceFactory";
import { PreferencesServiceFactory } from "@/Application/Preferences/Models/PreferencesServiceFactory";
import type { WebAccess } from "@/Application/Workspace/Interfaces/WebAccess";
import { MockNativeBridge } from "@/Infrastructure/Native/Mock/Models/MockNativeBridge";
import { AppBootstrap } from "@/Views/Layouts/AppBootstrap";
import { ErrorBoundary } from "@/Views/Layouts/ErrorBoundary";

import { fakeMcpServices } from "@test/Fakes/FakeMcpServices";
import { fakePiAppRuntime } from "@test/Fakes/FakePiAppRuntime";

const offlineWeb: WebAccess = {
  search: () => Promise.resolve({ results: [], answeredBy: [], note: null, unavailable: false }),
  read: () => Promise.reject(new Error("offline")),
  download: () => Promise.reject(new Error("offline")),
};

function bootstrapProps(bridge: MockNativeBridge, env: Readonly<Record<string, string | undefined>> = {})
{
  const persistence = DatabaseServiceFactory.create(bridge);
  const preferences = PreferencesServiceFactory.create(persistence.preferences);

  return {
    env,
    bridge,
    persistence,
    preferences,
    piRuntime: fakePiAppRuntime(),
    mcpServices: fakeMcpServices(),
    web: offlineWeb,
    initialThemeMode: "system" as const,
    initialInterfaceScale: 1,
  };
}

describe("AppBootstrap", () => {
  it("owns one non-fatal persistence initialization after native startup", async () => {
    const bridge = new MockNativeBridge();
    const props = bootstrapProps(bridge);

    // As main.tsx does: the composition root initializes the index before the first render.
    await props.persistence.init();

    render(<AppBootstrap {...props} />);

    expect(await screen.findByTestId("chat-sidebar")).toBeInTheDocument();

    await waitFor(() => {
      expect(props.persistence.state.kind).toBe("ready");
    });

    expect(bridge.calls.filter((call) => call === "load")).toHaveLength(1);
  });

  it("opens the very first start straight into a conversation of one new project", async () => {
    const bridge = new MockNativeBridge();
    const props = bootstrapProps(bridge);
    await props.persistence.init();

    // As main.tsx renders it: Strict Mode runs the first-start check twice.
    render(
      <StrictMode>
        <AppBootstrap {...props} />
      </StrictMode>,
    );

    expect(await screen.findByTestId("conversation")).toBeInTheDocument();
    expect(screen.getByTestId("chat-sidebar")).toBeInTheDocument();
    // Strict Mode mounts twice: the first project is still created once.
    await waitFor(async () => expect(await props.persistence.projects.list()).toHaveLength(1));
  });

  it("renders a diagnosable fallback when frontend configuration is invalid", () => {
    const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const bridge = new MockNativeBridge();

    render(
      <ErrorBoundary>
        <AppBootstrap {...bootstrapProps(bridge, { VITE_PROVIDER_TOKEN: "not-rendered" })} />
      </ErrorBoundary>,
    );

    expect(screen.getByTestId("error-boundary")).toBeInTheDocument();
    expect(screen.getByText(/unsupported frontend environment variables/)).toBeInTheDocument();
    expect(screen.queryByText("The editor, layer tree and chat arrive in later milestones.")).not.toBeInTheDocument();

    consoleSpy.mockRestore();
  });
});
