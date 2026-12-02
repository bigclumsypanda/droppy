// @vitest-environment jsdom
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { ACP_FALLBACK_REGISTRY } from "@/Application/Agents/Acp/Config/AcpAgentConfig";
import { AcpAgentCatalog } from "@/Application/Agents/Acp/Models/AcpAgentCatalog";
import type { AcpAgentHost } from "@/Application/Agents/Acp/Models/AcpAgentHost";
import { AcpAgents } from "@/Application/Agents/Acp/Models/AcpAgents";
import { AcpCustomAgents } from "@/Application/Agents/Acp/Models/AcpCustomAgents";
import type { SystemAccessPort } from "@/Application/Ports/Interfaces/SystemAccessPort";
import type { SystemAccessState } from "@/Application/Ports/Interfaces/SystemAccessState";
import { MockNativeBridge } from "@/Infrastructure/Native/Mock/Models/MockNativeBridge";
import { FirstRunSetup } from "@/Views/Containers/Setup/FirstRunSetup";
import { AcpSwitch } from "@/Views/Models/Chat/AcpSwitch";
import { SpeechModelLoads } from "@/Views/Models/Voice/SpeechModelLoads";
import { SpeechSettingsStore } from "@/Views/Models/Voice/SpeechSettingsStore";

import { fakePiAppRuntime } from "@test/Fakes/FakePiAppRuntime";
import { renderWithNotifications } from "@test/render-with-notifications";

function acpParts(settings: SpeechSettingsStore)
{
  const found = { claude: "C:/claude.exe", npx: "C:/npx.cmd" };

  const host = {
    agent: AcpAgents.define(ACP_FALLBACK_REGISTRY[0]!, found, null),
    subscribe: () => () => undefined,
    start: () => Promise.resolve(),
    stop: () => Promise.resolve(),
    repick: () => Promise.resolve(),
    state: () => "off" as const,
  } as unknown as AcpAgentHost;

  const custom = new AcpCustomAgents({ list: () => Promise.resolve([]), put: () => Promise.resolve(), remove: () => Promise.resolve() });
  const catalog = new AcpAgentCatalog({ download: () => Promise.reject(new Error("offline")) }, { findPrograms: () => Promise.resolve(found) }, custom);
  const acpSwitch = new AcpSwitch({ host, settings: { current: () => settings.current, update: (patch) => settings.update(patch), subscribe: (listener) => settings.subscribe(listener) } });

  return { acpSwitch, acp: { catalog, host, custom } };
}

async function renderSetup(bridge: MockNativeBridge, onFinish: () => void, access: SystemAccessPort = bridge): Promise<SpeechSettingsStore>
{
  const settings = new SpeechSettingsStore(null);
  await settings.load();
  const runtime = fakePiAppRuntime();

  renderWithNotifications(
    <FirstRunSetup
      speech={bridge}
      access={access}
      settings={settings}
      loads={new SpeechModelLoads(bridge)}
      providerRegistry={runtime.providerRegistry}
      authPort={runtime.authPort}
      {...acpParts(settings)}
      onFinish={onFinish}
    />,
  );

  return settings;
}

/** A Mac's Privacy & Security: the microphone not asked yet, the screen off until the user turns it on. */
function macAccess(): SystemAccessPort & { readonly asked: string[]; grant: (states: readonly SystemAccessState[]) => void }
{
  let states: readonly SystemAccessState[] = [
    { access: "microphone", grant: "notAsked" },
    { access: "screenRecording", grant: "missing" },
    { access: "accessibility", grant: "granted" },
    { access: "inputMonitoring", grant: "granted" },
  ];

  const asked: string[] = [];

  return {
    asked,
    grant: (next) => {
      states = next;
    },
    listSystemAccess: () => Promise.resolve(states),
    askSystemAccess: (access) => {
      asked.push(access);

      return Promise.resolve();
    },
    restartForSystemAccess: () => Promise.resolve(),
  };
}

describe("FirstRunSetup", () => {
  it("starts with the permissions a Mac asks for, offers each the way the system takes it and sees them turned on", async () => {
    const access = macAccess();
    await renderSetup(new MockNativeBridge(), () => undefined, access);

    expect(await screen.findByRole("heading", { level: 1 })).toHaveTextContent("Let Droppy hear, see and help");
    expect(screen.getByRole("status")).toHaveTextContent("2 permissions are still off.");
    expect(screen.getByTestId("setup-access-accessibility")).toHaveTextContent("Allowed");

    fireEvent.click(within(screen.getByTestId("setup-access-microphone")).getByRole("button", { name: "Allow" }));
    fireEvent.click(within(screen.getByTestId("setup-access-screenRecording")).getByRole("button", { name: "Open System Settings" }));
    await waitFor(() => expect(access.asked).toEqual(["microphone", "screenRecording"]));
    expect(screen.getByTestId("setup-access-restart")).toHaveTextContent("Restart Droppy");

    access.grant([
      { access: "microphone", grant: "granted" },
      { access: "screenRecording", grant: "granted" },
      { access: "accessibility", grant: "granted" },
      { access: "inputMonitoring", grant: "granted" },
    ]);

    fireEvent.focus(window);

    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("Everything is allowed."));
    expect(screen.queryByTestId("setup-access-restart")).not.toBeInTheDocument();

    fireEvent.click(screen.getByTestId("setup-next"));
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Give Droppy ears");
  });

  it("has no permissions step where the system asks for none", async () => {
    await renderSetup(new MockNativeBridge(), () => undefined);

    expect(await screen.findByRole("heading", { level: 1 })).toHaveTextContent("Give Droppy ears");
    expect(screen.queryByTestId("setup-step-access")).not.toBeInTheDocument();
  });

  it("lets Droppy think with an API key or with an agent already on this computer, one or the other", async () => {
    const bridge = new MockNativeBridge();
    const settings = await renderSetup(bridge, () => undefined);

    await waitFor(() => expect(screen.getByTestId("setup-next")).toBeEnabled());
    fireEvent.click(screen.getByTestId("setup-next"));
    await waitFor(() => expect(screen.getByTestId("setup-next")).toBeEnabled());
    fireEvent.click(screen.getByTestId("setup-step-ai"));

    expect(screen.getByRole("radio", { name: /An AI model with an API key/u })).toBeChecked();
    expect(screen.getByTestId("pi-provider-settings")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("radio", { name: /An agent on this computer/u }));

    await waitFor(() => expect(settings.current.acpOn).toBe(true));
    expect(await screen.findByTestId("acp-agent-claude-acp")).toHaveTextContent("Installed");
    expect(screen.queryByTestId("pi-provider-settings")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("radio", { name: /An AI model with an API key/u }));
    await waitFor(() => expect(settings.current.acpOn).toBe(false));
  });

  it("loads the ears, then the voice, already installed, then lets the look and the AI model be skipped", async () => {
    const bridge = new MockNativeBridge();
    const onFinish = vi.fn();
    await renderSetup(bridge, onFinish);

    // Everything the mock offers is installed: each part loads by itself and Next opens.
    await waitFor(() => expect(screen.getByTestId("setup-next")).toBeEnabled());
    expect(bridge.calls).toContain("loadRecognizer");
    expect(screen.getByTestId("setup-voice-status")).toHaveTextContent("Droppy can hear you.");

    fireEvent.click(screen.getByTestId("setup-next"));
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Give Droppy a voice");
    await waitFor(() => expect(screen.getByTestId("setup-voice-status")).toHaveTextContent("Droppy can speak."));

    fireEvent.click(screen.getByTestId("setup-next"));
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Make Droppy yours");

    fireEvent.click(screen.getByTestId("setup-skip"));
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Choose how Droppy thinks");
    expect(onFinish).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Start talking" }));
    expect(onFinish).toHaveBeenCalledOnce();
  });

  it("keeps each voice step until its model is installed: the ears with the title model, then the voice", async () => {
    const bridge = new MockNativeBridge();
    const catalog = await bridge.speechCatalog();
    // Nothing installed but what the user installs here.
    const installed = new Set<string>();
    const installModel = bridge.installSpeechModel.bind(bridge);

    vi.spyOn(bridge, "installSpeechModel").mockImplementation((id, onProgress) => {
      installed.add(id);

      return installModel(id, onProgress);
    });

    vi.spyOn(bridge, "speechCatalog").mockImplementation(() => Promise.resolve(catalog.map((model) => ({ ...model, installed: installed.has(model.id) }))));
    await renderSetup(bridge, () => undefined);

    const install = await screen.findByTestId("setup-voice-install");

    // The recognizer and the voice activity detector (566 MB), with the title model every install has (496 MB).
    expect(install).toHaveTextContent(/Install · 1\.0\sGB/);
    expect(screen.getByTestId("setup-next")).toBeDisabled();
    expect(screen.getByTestId("setup-step-speaking")).toBeDisabled();

    fireEvent.click(install);

    await waitFor(() => expect(screen.getByTestId("setup-next")).toBeEnabled());
    expect(bridge.calls.filter((call) => call === "installSpeechModel")).toHaveLength(3);

    fireEvent.click(screen.getByTestId("setup-next"));
    const voice = await screen.findByTestId("setup-voice-install");

    expect(voice).toHaveTextContent(/Install · 129\sMB/);
    expect(screen.getByTestId("setup-step-look")).toBeDisabled();

    fireEvent.click(voice);

    await waitFor(() => expect(screen.getByTestId("setup-next")).toBeEnabled());
    expect(bridge.calls.filter((call) => call === "installSpeechModel")).toHaveLength(4);
  });

  it("waits for the user's own speech settings before choosing", async () => {
    const bridge = new MockNativeBridge();
    const settings = new SpeechSettingsStore(null);
    const runtime = fakePiAppRuntime();

    renderWithNotifications(
      <FirstRunSetup
        speech={bridge}
        access={bridge}
        settings={settings}
        loads={new SpeechModelLoads(bridge)}
        providerRegistry={runtime.providerRegistry}
        authPort={runtime.authPort}
        {...acpParts(settings)}
        onFinish={() => undefined}
      />,
    );

    await screen.findByTestId("speech-model-whisper-turbo");
    expect(bridge.calls).not.toContain("loadRecognizer");

    await settings.load();
    await waitFor(() => expect(bridge.calls).toContain("loadRecognizer"));
  });
});
