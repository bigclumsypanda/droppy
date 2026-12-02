import { describe, expect, it } from "vitest";

import { APP_MIGRATION_CHAIN } from "@/Application/Persistence/Config/AppMigrationChain";
import { DatabaseServiceFactory } from "@/Application/Persistence/Database/DatabaseServiceFactory";
import { MigrationRunner } from "@/Application/Persistence/Migrations/MigrationRunner";
import { MockNativeBridge } from "@/Infrastructure/Native/Mock/Models/MockNativeBridge";

const AT = "2026-12-02T00:00:00.000Z";

function own(chatId: string, name: string): { id: string; name: string; look: string; persona: string; createdAt: string; updatedAt: string }
{
  return { id: chatId, name, look: "{}", persona: JSON.stringify({ name, instructions: "" }), createdAt: AT, updatedAt: AT };
}

describe("CompanionPresetRepository", () => {
  it("binds each chat on its own, keeps a chat's own preset under its id, and deletes it with the chat", async () => {
    const persistence = DatabaseServiceFactory.create(new MockNativeBridge());
    await persistence.init();
    const chat = (id: string) => persistence.chat.createSession({ id, title: "{}", createdAt: AT, updatedAt: AT, projectId: "preset-repo-project" });

    await chat("preset-repo-a");
    await chat("preset-repo-b");
    await persistence.companionPresets.bind("preset-repo-a", "yodo");

    expect(await persistence.companionPresets.binding("preset-repo-a")).toBe("yodo");
    expect(await persistence.companionPresets.binding("preset-repo-b")).toBeNull();
    // Wearing a preset does not move the chat up the list.
    expect((await persistence.chat.getSession("preset-repo-a"))?.updatedAt).toBe(AT);

    await persistence.companionPresets.keepOwn(own("preset-repo-b", "Shrok"));
    expect(await persistence.companionPresets.binding("preset-repo-b")).toBe("custom");
    expect((await persistence.companionPresets.own("preset-repo-b"))?.name).toBe("Shrok");
    expect(await persistence.companionPresets.own("preset-repo-a")).toBeNull();

    await persistence.chat.copyCompanion("preset-repo-b", "preset-repo-a");
    expect((await persistence.companionPresets.own("preset-repo-a"))?.name).toBe("Shrok");

    await persistence.chat.deleteSession("preset-repo-b");
    expect(await persistence.companionPresets.own("preset-repo-b")).toBeNull();

    await persistence.projects.remove("preset-repo-project");
    expect(await persistence.companionPresets.own("preset-repo-a")).toBeNull();

    await persistence.close();
  });

  it("keeps a chat made before presets, which then wears the default", async () => {
    const bridge = new MockNativeBridge();
    const [baseline] = APP_MIGRATION_CHAIN.migrations;

    await MigrationRunner.run(bridge, { ...APP_MIGRATION_CHAIN, migrations: [baseline!] });
    await bridge.execute("INSERT INTO chat_sessions (id, title, created_at, updated_at, project_id) VALUES (?, ?, ?, ?, ?)", ["preset-repo-old", '{"title":"Old"}', AT, AT, "p"]);

    const outcome = await MigrationRunner.run(bridge);

    expect(outcome.applied).toEqual([2]);
    expect(await bridge.select("SELECT id, title, companion_preset_id FROM chat_sessions")).toEqual([{ id: "preset-repo-old", title: '{"title":"Old"}', companion_preset_id: null }]);
  });
});
