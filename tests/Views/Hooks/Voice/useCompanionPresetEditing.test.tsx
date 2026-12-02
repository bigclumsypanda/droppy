import { act, renderHook, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { DatabaseServiceFactory } from "@/Application/Persistence/Database/DatabaseServiceFactory";
import { BUILT_IN_COMPANION_PRESETS } from "@/Application/Preferences/Config/CompanionPresetConfig";
import { CompanionPresetStore } from "@/Application/Preferences/Models/CompanionPresetStore";
import { MockNativeBridge } from "@/Infrastructure/Native/Mock/Models/MockNativeBridge";
import { useCompanionPresetEditing } from "@/Views/Hooks/Voice/useCompanionPresetEditing";
import { SpeechSettingsStore } from "@/Views/Models/Voice/SpeechSettingsStore";

const GENIO = BUILT_IN_COMPANION_PRESETS.find((preset) => preset.id === "genio")!;
const DORRI = BUILT_IN_COMPANION_PRESETS.find((preset) => preset.id === "dorri")!;
const CHAT = "editing-hook-chat";

async function setup(): Promise<{ settings: SpeechSettingsStore; store: CompanionPresetStore }>
{
  const persistence = DatabaseServiceFactory.create(new MockNativeBridge());
  await persistence.init();
  await persistence.chat.createSession({ id: CHAT, title: "{}", createdAt: "2026-12-02T00:00:00.000Z", updatedAt: "2026-12-02T00:00:00.000Z", projectId: "editing-hook-project" });

  return { settings: new SpeechSettingsStore(null), store: new CompanionPresetStore(persistence.companionPresets) };
}

describe("useCompanionPresetEditing", () => {
  it("changes the default in place, and puts a change to a character into the chat's own preset", async () => {
    const { settings, store } = await setup();

    const { result } = renderHook(() =>
      useCompanionPresetEditing(settings, store, CHAT, (error) => {
        throw error;
      })
    );

    act(() => result.current.changePersona({ name: "Jimmy" }));
    expect(settings.current.name).toBe("Jimmy");

    act(() => result.current.wear(GENIO.id));
    await waitFor(() => expect(result.current.preset?.id).toBe(GENIO.id));
    expect(result.current.persona).toEqual(GENIO.persona);
    // The pick is remembered for new chats.
    expect(settings.current.companionPreset).toBe(GENIO.id);

    act(() => result.current.changeLook({ ...GENIO.look, head: "tricorn" }));
    await waitFor(() => expect(result.current.own?.look.head).toBe("tricorn"));
    expect(result.current.preset).toBe(result.current.own);
    expect(GENIO.look.head).toBe("ponytail");
    expect(settings.current.look.head).toBe("none");
  });

  it("asks before a change to a character replaces the chat's own preset", async () => {
    const { settings, store } = await setup();

    const { result } = renderHook(() =>
      useCompanionPresetEditing(settings, store, CHAT, (error) => {
        throw error;
      })
    );

    act(() => result.current.wear(GENIO.id));
    await waitFor(() => expect(result.current.preset?.id).toBe(GENIO.id));
    act(() => result.current.changePersona({ name: "Genio Two" }));
    await waitFor(() => expect(result.current.own?.persona.name).toBe("Genio Two"));

    act(() => result.current.wear(DORRI.id));
    await waitFor(() => expect(result.current.preset?.id).toBe(DORRI.id));
    act(() => result.current.changeLook({ ...DORRI.look, outfit: "scarf" }));
    expect(result.current.replacing).toBe(true);

    act(() => result.current.keep());
    expect(result.current.replacing).toBe(false);
    expect(result.current.own?.persona.name).toBe("Genio Two");

    act(() => result.current.changeLook({ ...DORRI.look, outfit: "scarf" }));
    act(() => result.current.replace());
    await waitFor(() => expect(result.current.own?.look.outfit).toBe("scarf"));
    expect(result.current.own?.name).toBe("Dorri");
  });
});
