/**
 * A distinctive credential fixture must never reach the SQLite index, app-data settings files, project rows or chat
 * history (logs and diagnostics: `redteam.test.ts`).
 */

import { describe, expect, it } from "vitest";

import { DatabaseServiceFactory } from "@/Application/Persistence/Database/DatabaseServiceFactory";
import { PiCredentialStoreFactory } from "@/Infrastructure/Ai/Pi/Models/PiCredentialStoreFactory";
import { MockNativeBridge } from "@/Infrastructure/Native/Mock/Models/MockNativeBridge";
import { openProject } from "@test/ProjectFileFixtures";

const FIXTURE_SECRET = "sk-droppy-leak-fixture-4f7a9c2e";
const PROFILE_ID = "profile-leak-test";

describe("credential leak regression", () => {
  it("the fixture secret stays out of SQLite, app files, projects, chats and settings", async () => {
    const bridge = new MockNativeBridge();
    const persistence = DatabaseServiceFactory.create(bridge);
    await persistence.init();
    const credentials = PiCredentialStoreFactory.create({ port: bridge, listProviderIds: () => Promise.resolve([PROFILE_ID]) });

    await persistence.providers.upsertProfile({
      id: PROFILE_ID,
      name: "Leak test provider",
      providerType: "openai-compatible",
      baseUrl: "https://api.openai.com/v1",
      updatedAt: new Date(0).toISOString(),
    });

    await credentials.modify(PROFILE_ID, () => Promise.resolve({ type: "api_key", key: FIXTURE_SECRET }));
    await expect(credentials.read(PROFILE_ID)).resolves.toEqual({ type: "api_key", key: FIXTURE_SECRET });

    await persistence.preferences.set("appearance.theme", JSON.stringify({ theme: "dark" }), new Date(0).toISOString());
    await bridge.writeTextFile("settings.json", JSON.stringify({ window: { width: 1200, height: 800 } }));

    const project = await openProject({ name: "Leak test project", bridge });
    const accessor = project.accessor();
    const current = project.current();

    if (accessor === null || current === null) {
      throw new Error("expected an open project");
    }

    await accessor.update({ ...current, agentConfiguration: { ...current.agentConfiguration, instructions: { markdown: "Be brief.", enabled: true, updatedAt: null } } }, "Instructions");
    await persistence.chat.createSession({ id: "chat-leak-test", title: "Leak test chat", createdAt: new Date(0).toISOString(), updatedAt: new Date(0).toISOString(), projectId: current.id });
    await persistence.chat.commitMessage("chat-leak-test", { id: "msg-leak-test", role: "user", content: "Hello", createdAt: new Date(0).toISOString() });

    // Dump every SQLite table so future tables cannot quietly host secrets.
    let databaseDump = "";
    const tables = await bridge.select("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'");

    for (const table of tables) {
      const name = String(table["name"]);
      const rows = await bridge.select(`SELECT * FROM "${name}"`);
      databaseDump += JSON.stringify(rows);
    }

    expect(databaseDump).not.toContain("api_key");
    expect(databaseDump).not.toContain("authorization");

    const settingsFile = await bridge.readTextFile("settings.json");
    const appDataDump = JSON.stringify(settingsFile);
    const projectDump = JSON.stringify(await bridge.select("SELECT * FROM projects"));

    const chatDump = JSON.stringify([
      await bridge.select("SELECT * FROM chat_sessions"),
      await bridge.select("SELECT * FROM chat_messages"),
      await bridge.select("SELECT * FROM chat_tool_events"),
      await bridge.select("SELECT * FROM chat_attachment_sources"),
    ]);

    expect(projectDump).toContain("Leak test project");
    expect(projectDump).toContain("Be brief.");
    expect(chatDump).toContain("Leak test chat");

    for (
      const [label, surface] of [
        ["SQLite index", databaseDump],
        ["app-data files", appDataDump],
        ["projects table", projectDump],
        ["chat tables", chatDump],
        ["preferences repository", JSON.stringify(await persistence.preferences.list())],
      ] as const
    ) {
      expect(surface.toLowerCase(), `${label} must not contain the credential fixture`).not.toContain(FIXTURE_SECRET.toLowerCase());
    }
  });
});
