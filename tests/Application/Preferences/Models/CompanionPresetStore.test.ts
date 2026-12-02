import { describe, expect, it } from "vitest";

import { DatabaseServiceFactory } from "@/Application/Persistence/Database/DatabaseServiceFactory";
import type { DatabaseService } from "@/Application/Persistence/Interfaces/DatabaseService";
import { BUILT_IN_COMPANION_PRESETS, CUSTOM_COMPANION_PRESET } from "@/Application/Preferences/Config/CompanionPresetConfig";
import { DEFAULT_COMPANION_LOOK } from "@/Application/Preferences/Config/SpeechPreferenceConfig";
import type { CompanionPersona } from "@/Application/Preferences/Interfaces/CompanionPersona";
import { CompanionPresetStore } from "@/Application/Preferences/Models/CompanionPresetStore";
import { MockNativeBridge } from "@/Infrastructure/Native/Mock/Models/MockNativeBridge";

const AT = "2026-12-02T00:00:00.000Z";
const OWN: CompanionPersona = { name: "Jimmy", instructions: "Be rude." };
const YODO = BUILT_IN_COMPANION_PRESETS.find((preset) => preset.id === "yodo")!;
const SHROK = BUILT_IN_COMPANION_PRESETS.find((preset) => preset.id === "shrok")!;

async function setup(): Promise<{ store: CompanionPresetStore; fresh: () => CompanionPresetStore; create: (id: string) => Promise<void>; close: () => Promise<void>; persistence: DatabaseService }>
{
  const persistence = DatabaseServiceFactory.create(new MockNativeBridge());
  await persistence.init();
  const create = (id: string) => persistence.chat.createSession({ id, title: "{}", createdAt: AT, updatedAt: AT, projectId: "store-project" });

  await create("store-chat-a");
  await create("store-chat-b");

  return { store: new CompanionPresetStore(persistence.companionPresets), fresh: () => new CompanionPresetStore(persistence.companionPresets), create, close: () => persistence.close(), persistence };
}

describe("CompanionPresetStore", () => {
  it("offers ten built-in characters, each with its own name, look and instructions", () => {
    expect(BUILT_IN_COMPANION_PRESETS).toHaveLength(10);
    expect(new Set(BUILT_IN_COMPANION_PRESETS.map((preset) => preset.id)).size).toBe(10);
    expect(new Set(BUILT_IN_COMPANION_PRESETS.map((preset) => JSON.stringify(preset.look))).size).toBe(10);
    expect(BUILT_IN_COMPANION_PRESETS.every((preset) => preset.persona.instructions.includes(preset.persona.name))).toBe(true);
    expect(BUILT_IN_COMPANION_PRESETS.some((preset) => preset.id === CUSTOM_COMPANION_PRESET)).toBe(false);
  });

  it("gives each chat its own companion and leaves the others on the default", async () => {
    const { store, fresh, close } = await setup();

    await store.wear("store-chat-a", YODO.id);

    expect(store.worn("store-chat-a", { look: DEFAULT_COMPANION_LOOK, persona: OWN }).look.head).toBe("elfears");
    expect(store.worn("store-chat-b", { look: DEFAULT_COMPANION_LOOK, persona: OWN })).toEqual({ presetId: null, look: DEFAULT_COMPANION_LOOK, persona: OWN });

    // A turn in a chat that is not open reads that chat's binding, from a store that has not seen it yet.
    expect(await fresh().personaOf("store-chat-a", OWN)).toEqual(YODO.persona);
    expect(await fresh().personaOf("store-chat-b", OWN)).toEqual(OWN);

    await store.wear("store-chat-a", null);
    expect(await fresh().personaOf("store-chat-a", OWN)).toEqual(OWN);

    await close();
  });

  it("puts a change to a worn preset into the chat's own, and leaves the built-in one as it was", async () => {
    const { store, fresh, close } = await setup();

    await store.wear("store-chat-a", SHROK.id);
    await store.keepOwn("store-chat-a", { ...SHROK.look, outfit: "jacket" }, { ...SHROK.persona, name: "Shrok Jr" }, SHROK.name);

    const reread = fresh();
    await reread.watch("store-chat-a");
    expect(reread.presetOf("store-chat-a")).toMatchObject({ name: "Shrok", look: { outfit: "jacket" }, persona: { name: "Shrok Jr" } });
    expect(reread.ownOf("store-chat-a")).toBe(reread.presetOf("store-chat-a"));
    expect(SHROK.look.outfit).toBe("robe");

    // Back to a character, the chat's own stays to go back to.
    await store.wear("store-chat-a", YODO.id);
    await store.wear("store-chat-a", CUSTOM_COMPANION_PRESET);
    expect(store.presetOf("store-chat-a")?.persona.name).toBe("Shrok Jr");

    await expect(store.wear("store-chat-b", CUSTOM_COMPANION_PRESET)).rejects.toThrow("no companion preset");
    await expect(store.wear("store-chat-b", "missing")).rejects.toThrow("no companion preset");

    await close();
  });

  it("holds what is chosen for a new chat and gives it to the chat the moment it is kept", async () => {
    const { store, fresh, create, close } = await setup();

    await store.wear(null, YODO.id);
    await store.keepOwn(null, { ...YODO.look, eyes: "shiny" }, YODO.persona, YODO.name);
    expect(store.presetOf(null)?.look.eyes).toBe("shiny");

    await create("store-chat-new");
    store.adopt("store-chat-new");

    // Memory answers at once, before the writes land; then the database has it too.
    expect(await store.personaOf("store-chat-new", OWN)).toEqual(YODO.persona);
    expect(store.presetOf(null)).toBeNull();
    await new Promise((resolve) => setTimeout(resolve, 20));
    const reread = fresh();
    await reread.watch("store-chat-new");
    expect(reread.presetOf("store-chat-new")?.look.eyes).toBe("shiny");

    await store.wear(null, SHROK.id);
    store.forgetNewChat();
    expect(store.presetOf(null)).toBeNull();

    await close();
  });

  it("gives a new chat the user's last pick, and a chat whose preset is gone the default", async () => {
    const { store, fresh, create, close, persistence } = await setup();
    let picked: string | null = SHROK.id;

    store.follow(() => picked);
    expect(store.presetOf(null)?.id).toBe(SHROK.id);

    await create("store-chat-picked");
    store.adopt("store-chat-picked");
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(await fresh().personaOf("store-chat-picked", OWN)).toEqual(SHROK.persona);

    // An older chat with nothing of its own keeps the default, whatever was picked since.
    expect(await fresh().personaOf("store-chat-b", OWN)).toEqual(OWN);

    // Bound to a preset that is gone (its own row missing, or no longer built in): the default.
    await persistence.companionPresets.bind("store-chat-b", "custom");
    await persistence.companionPresets.bind("store-chat-a", "no-longer-built-in");
    expect(await fresh().personaOf("store-chat-b", OWN)).toEqual(OWN);
    expect(await fresh().personaOf("store-chat-a", OWN)).toEqual(OWN);

    // Nothing picked: a new chat wears the default.
    picked = null;
    expect(store.presetOf(null)).toBeNull();

    await close();
  });
});
