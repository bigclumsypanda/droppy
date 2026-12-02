import { describe, expect, it, vi } from "vitest";

import { SCHEMA_MIGRATIONS_BOOTSTRAP_SQL } from "@/Application/Persistence/Config/Migrations";
import { DatabaseServiceFactory } from "@/Application/Persistence/Database/DatabaseServiceFactory";
import type { DatabaseService } from "@/Application/Persistence/Interfaces/DatabaseService";
import type { ProjectRecord } from "@/Application/Persistence/Interfaces/ProjectRecord";
import { MockNativeBridge } from "@/Infrastructure/Native/Mock/Models/MockNativeBridge";

const T = (n: number): string => `2026-09-0${n}T12:00:00.000Z`;

function projectRecord(id: string, overrides: Partial<ProjectRecord> = {}): ProjectRecord
{
  return {
    id,
    name: id,
    createdAt: T(1),
    updatedAt: T(1),
    openedAt: null,
    revision: 0,
    agentConfiguration: "{}",
    files: "[]",
    coverFileId: null,
    folder: null,
    runtime: "pi",
    ...overrides,
  };
}

async function readyService(bridge?: MockNativeBridge): Promise<DatabaseService>
{
  const service = DatabaseServiceFactory.create(bridge ?? new MockNativeBridge());
  const state = await service.init();
  expect(state.kind).toBe("ready");

  return service;
}

describe("DatabaseServiceFactory.create — initialization", () => {
  it("initializes only once for the shared app lifecycle", async () => {
    const bridge = new MockNativeBridge();
    const load = vi.spyOn(bridge, "load");
    const service = DatabaseServiceFactory.create(bridge);

    const [first, second] = await Promise.all([service.init(), service.init()]);
    const later = await service.init();

    expect(first).toEqual(second);
    expect(later).toEqual(first);
    expect(load).toHaveBeenCalledTimes(1);
  });

  it("simulated native failure (locked/unavailable DB) yields a diagnosable state", async () => {
    const bridge = new MockNativeBridge();
    bridge.failWith = new Error("database is locked");
    const service = DatabaseServiceFactory.create(bridge);

    const state = await service.init();

    expect(state.kind).toBe("unavailable");
    expect(state.writable).toBe(false);
    expect(state.detail).toContain("database is locked");
    expect(state.detail).toContain("Project files are unaffected");

    await expect(service.projects.get("missing")).rejects.toMatchObject({ code: "db.unavailable" });
    await expect(service.projects.insert(projectRecord("p1"))).rejects.toMatchObject({ code: "db.unavailable" });
  });

  it("simulated migration failure yields a degraded, diagnosable, read-only state", async () => {
    const bridge = new MockNativeBridge();
    // The last v1 table conflicts after earlier DDL has succeeded, so the
    // migration transaction must roll all of that earlier DDL back.
    await bridge.execute("CREATE TABLE preferences (wrong_shape TEXT NOT NULL)");
    const service = DatabaseServiceFactory.create(bridge);

    const state = await service.init();

    expect(state.kind).toBe("degraded");
    expect(state.writable).toBe(false);
    expect(state.detail).toContain("migration failed");
    expect(state.detail).toContain("Project files are unaffected");

    const rows = await bridge.select("SELECT COUNT(*) AS count FROM schema_migrations");
    expect(Number(rows[0]?.["count"])).toBe(0);
    const tables = await bridge.select(`SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'`);
    expect(tables.map((row) => row["name"])).not.toContain("projects");
  });

  it("a future schema version opens in degraded read-only mode, never downgrades", async () => {
    const bridge = new MockNativeBridge();
    await bridge.execute(SCHEMA_MIGRATIONS_BOOTSTRAP_SQL);
    await bridge.execute("INSERT INTO schema_migrations (version, name, applied_at) VALUES (?, ?, ?)", [99, "future", "2026-09-04T00:00:00.000Z"]);
    const service = DatabaseServiceFactory.create(bridge);

    const state = await service.init();

    expect(state.kind).toBe("degraded");
    expect(state.schemaVersion).toBe(99);
    expect(state.writable).toBe(false);
    expect(state.detail).toContain("99");

    // Reads still work (diagnosable), writes are refused.
    expect(await service.schema.getCurrentVersion()).toBe(99);
    await expect(service.projects.insert(projectRecord("p1"))).rejects.toMatchObject({ code: "db.readonly" });
  });
});

describe("projects repository", () => {
  it("lists projects in the order they were dragged into, the others after them newest first, and opening moves nothing", async () => {
    const service = await readyService();

    await service.projects.insert(projectRecord("a", { createdAt: T(1) }));
    await service.projects.insert(projectRecord("b", { createdAt: T(2) }));
    await service.projects.insert(projectRecord("c", { createdAt: T(3) }));
    await service.projects.markOpened("a", T(4));

    expect((await service.projects.list()).map((record) => record.id)).toEqual(["c", "b", "a"]);

    await service.projects.reorder(["a", "c"]);

    expect((await service.projects.list()).map((record) => record.id)).toEqual(["a", "c", "b"]);
    expect((await service.projects.get("a"))?.openedAt).toBe(T(4));
    expect(await service.projects.get("missing")).toBeNull();
  });

  it("writes a change only over the revision it was read at", async () => {
    const service = await readyService();
    await service.projects.insert(projectRecord("p", { revision: 3 }));

    expect(await service.projects.update(projectRecord("p", { name: "Renamed", revision: 4 }), 3)).toBe(true);
    // A writer that read revision 3 too lost the race: nothing is written.
    expect(await service.projects.update(projectRecord("p", { name: "Stale", revision: 4 }), 3)).toBe(false);

    expect(await service.projects.get("p")).toMatchObject({ name: "Renamed", revision: 4 });
  });

  it("removes a project and lists every project's file library for the sweep", async () => {
    const service = await readyService();
    await service.projects.insert(projectRecord("keep", { files: '[{"sha256":"aa"}]' }));
    await service.projects.insert(projectRecord("drop", { files: '[{"sha256":"bb"}]' }));

    await service.projects.remove("drop");

    expect(await service.projects.fileLists()).toEqual(['[{"sha256":"aa"}]']);
  });
});

describe("chat repository — transactional commit", () => {
  it("commits a message with related tool events atomically and bumps the session", async () => {
    const service = await readyService();

    await service.chat.createSession({
      id: "session-1",
      title: "Fix the logo",
      createdAt: T(1),
      updatedAt: T(1),
      projectId: "project-1",
    });

    await service.chat.commitMessage("session-1", {
      id: "msg-1",
      role: "assistant",
      content: "I will edit the layer",
      createdAt: T(2),
      toolEvents: [
        { id: "evt-1", toolName: "edit_layer", args: '{"layer":"logo"}', createdAt: T(2) },
        { id: "evt-2", toolName: "set_fill", result: "ok", createdAt: T(2) },
      ],
    }, T(3));

    const messages = await service.chat.listMessages("session-1");
    expect(messages.map((msg) => msg.id)).toEqual(["msg-1"]);
    const events = await service.chat.listToolEvents("msg-1");
    expect(events.map((event) => event.id)).toEqual(["evt-1", "evt-2"]);
    expect((await service.chat.getSession("session-1"))?.updatedAt).toBe(T(3));
  });

  it("rolls back the whole commit when a later step fails (no partial rows)", async () => {
    const service = await readyService();

    await service.chat.createSession({
      id: "session-1",
      title: "",
      createdAt: T(1),
      updatedAt: T(1),
      projectId: "project-1",
    });

    // The tool event id collides: the message insert succeeds and the event insert fails, so the whole batch must roll
    // back.
    await service.chat.commitMessage("session-1", {
      id: "msg-1",
      role: "assistant",
      content: "first",
      createdAt: T(2),
      toolEvents: [{ id: "evt-1", toolName: "edit_layer", createdAt: T(2) }],
    }, T(3));

    await expect(service.chat.commitMessage("session-1", {
      id: "msg-2",
      role: "assistant",
      content: "second",
      createdAt: T(3),
      toolEvents: [{ id: "evt-1", toolName: "edit_layer", createdAt: T(3) }],
    }, T(4))).rejects.toMatchObject({ code: "db.constraint" });

    expect(await service.chat.listMessages("session-1")).toHaveLength(1);
    expect((await service.chat.getSession("session-1"))?.updatedAt).toBe(T(3));
  });

  it("rejects references to unknown sessions (FK integrity)", async () => {
    const service = await readyService();

    await expect(service.chat.commitMessage("no-such-session", {
      id: "msg-x",
      role: "user",
      content: "hello",
      createdAt: T(1),
    })).rejects.toMatchObject({ code: "db.constraint" });
  });

  it("deletes a session with its messages and tool events without FK enforcement", async () => {
    // The production SQL pool does not guarantee `PRAGMA foreign_keys = ON`,
    // so cascades are explicit statements — this test disables FK enforcement
    // to prove the repository never relied on `ON DELETE CASCADE`.
    const bridge = new MockNativeBridge();
    const service = await readyService(bridge);
    await bridge.execute("PRAGMA foreign_keys = OFF");

    await service.chat.createSession({
      id: "session-1",
      title: "",
      createdAt: T(1),
      updatedAt: T(1),
      projectId: "project-1",
    });

    await service.chat.commitMessage("session-1", {
      id: "msg-1",
      role: "assistant",
      content: "first",
      createdAt: T(2),
      toolEvents: [{ id: "evt-1", toolName: "edit_layer", createdAt: T(2) }],
    }, T(3));

    await service.chat.deleteSession("session-1");

    expect(await service.chat.getSession("session-1")).toBeNull();
    expect(await service.chat.listMessages("session-1")).toEqual([]);
    expect(await service.chat.listToolEvents("msg-1")).toEqual([]);
  });
});

describe("provider repository — no secrets", () => {
  it("persists profiles and models", async () => {
    const service = await readyService();

    await service.providers.upsertProfile({
      id: "profile-1",
      name: "My OpenAI",
      providerType: "openai-compatible",
      baseUrl: "https://api.openai.com/v1",
      updatedAt: T(1),
    });

    await service.providers.upsertModel({
      id: "model-1",
      profileId: "profile-1",
      modelId: "gpt-4o",
      displayName: "GPT-4o",
      contextWindow: 128000,
    });

    const profile = await service.providers.getProfile("profile-1");

    expect(profile).toMatchObject({
      id: "profile-1",
      providerType: "openai-compatible",
      baseUrl: "https://api.openai.com/v1",
      isDefault: false,
    });

    const models = await service.providers.listModels("profile-1");
    expect(models[0]?.contextWindow).toBe(128000);
  });

  it("persists normalized model metadata and per-profile cache timestamps", async () => {
    const service = await readyService();

    await service.providers.upsertProfile({
      id: "profile-cache",
      name: "Cache",
      providerType: "local",
      baseUrl: "http://localhost:11434/v1",
      updatedAt: T(1),
    });

    await service.providers.upsertModel({
      id: "profile-cache:vendor/model:latest",
      profileId: "profile-cache",
      modelId: "vendor/model:latest",
      rawId: "models/vendor/model:latest",
      source: "manual",
      discoveryStatus: "not-currently-discovered",
      metadata: { family: "llama", nested: null },
      capabilities: {
        supportsToolCalling: null,
        supportsImageInput: null,
        contextWindowTokens: 32_000,
        maxOutputTokens: null,
        notes: [],
      },
      capabilitySource: "default",
      createdAt: T(1),
    });

    await service.providers.setModelCacheState!("profile-cache", {
      status: "success",
      lastAttemptedAt: T(2),
      lastRefreshedAt: T(2),
      modelCount: 1,
    });

    await expect(service.providers.listModels("profile-cache")).resolves.toMatchObject([
      {
        modelId: "vendor/model:latest",
        rawId: "models/vendor/model:latest",
        source: "manual",
        discoveryStatus: "not-currently-discovered",
        metadata: { family: "llama" },
        capabilities: { contextWindowTokens: 32_000 },
      },
    ]);

    await expect(service.providers.getModelCacheState!("profile-cache")).resolves.toMatchObject({
      status: "success",
      lastRefreshedAt: T(2),
      modelCount: 1,
    });
  });

  it("persists automatic capabilities separately from overrides and invalidates verification", async () => {
    const service = await readyService();

    for (const profileId of ["profile-capabilities-a", "profile-capabilities-b"]) {
      await service.providers.upsertProfile({
        id: profileId,
        name: profileId,
        providerType: "local",
        baseUrl: "http://localhost:11434/v1",
        updatedAt: T(1),
      });
    }

    await service.providers.upsertModel({
      id: "profile-capabilities-a:shared-model",
      profileId: "profile-capabilities-a",
      modelId: "shared-model",
      automaticCapabilities: {
        supportsToolCalling: "yes",
        supportsImageInput: "unknown",
        contextWindowTokens: 128_000,
        maxOutputTokens: 8_192,
        notes: [],
        lastVerifiedAt: T(2),
      },
      capabilityOverrides: { supportsToolCalling: "no" },
      lastVerifiedAt: T(2),
      createdAt: T(1),
    });

    await service.providers.upsertModel({
      id: "profile-capabilities-b:shared-model",
      profileId: "profile-capabilities-b",
      modelId: "shared-model",
      automaticCapabilities: {
        supportsToolCalling: "unknown",
        supportsImageInput: "yes",
        contextWindowTokens: 16_000,
        maxOutputTokens: 2_000,
        notes: [],
      },
      createdAt: T(1),
    });

    const first = (await service.providers.listModels("profile-capabilities-a"))[0]!;
    const second = (await service.providers.listModels("profile-capabilities-b"))[0]!;
    expect(first.capabilities.supportsToolCalling).toBe("no");
    expect(first.automaticCapabilities?.supportsToolCalling).toBe("yes");
    expect(first.capabilityProvenance?.supportsToolCalling).toBe("override");
    expect(second.capabilities.supportsToolCalling).toBe("unknown");
    expect(second.capabilities.supportsImageInput).toBe("yes");

    await service.providers.invalidateCapabilityVerification!("profile-capabilities-a");
    const invalidated = (await service.providers.listModels("profile-capabilities-a"))[0]!;
    expect(invalidated.lastVerifiedAt).toBeNull();
    expect(invalidated.capabilities.lastVerifiedAt).toBeNull();
    expect(invalidated.automaticCapabilities?.lastVerifiedAt).toBeNull();

    await service.providers.upsertModel({
      ...invalidated,
      automaticCapabilities: {
        ...invalidated.automaticCapabilities!,
        supportsToolCalling: "unknown",
      },
      capabilityOverrides: {},
      lastVerifiedAt: null,
    });

    const reset = (await service.providers.listModels("profile-capabilities-a"))[0]!;
    expect(reset.capabilities.supportsToolCalling).toBe("unknown");
    expect(reset.capabilityOverrides).toEqual({});
  });

  it("rejects credential-bearing provider URLs before a profile row is written", async () => {
    const bridge = new MockNativeBridge();
    const service = await readyService(bridge);

    for (
      const [id, baseUrl] of [
        ["embedded", "https://sk-sentinel-secret@api.example.test/v1"],
        ["query", "https://api.example.test/v1?api_key=sk-sentinel-secret"],
        ["bare-key", "https://api.example.test/v1?key=sk-sentinel-secret"],
      ] as const
    ) {
      await expect(service.providers.upsertProfile({
        id,
        name: id,
        providerType: "openai-compatible",
        baseUrl,
        updatedAt: T(1),
      })).rejects.toMatchObject({ code: "destination.invalid" });
    }

    await expect(bridge.select("SELECT * FROM provider_profiles")).resolves.toEqual([]);
  });

  it("keeps exactly one default profile and one default model per profile", async () => {
    const service = await readyService();

    await service.providers.upsertProfile({
      id: "profile-a",
      name: "A",
      providerType: "local",
      baseUrl: "http://localhost:11434",
      isDefault: false,
      updatedAt: T(1),
    });

    await service.providers.upsertProfile({
      id: "profile-b",
      name: "B",
      providerType: "local",
      baseUrl: "http://localhost:11435",
      isDefault: true,
      updatedAt: T(2),
    });

    // This is an upsert conflict, not a new row: it must still move the
    // default instead of silently preserving the old false value.
    await service.providers.upsertProfile({
      id: "profile-a",
      name: "A",
      providerType: "local",
      baseUrl: "http://localhost:11434",
      isDefault: true,
      updatedAt: T(3),
    });

    expect((await service.providers.listProfiles()).filter((profile) => profile.isDefault)).toEqual([expect.objectContaining({ id: "profile-a" })]);

    await service.providers.upsertModel({
      id: "model-a",
      profileId: "profile-a",
      modelId: "first",
      isDefault: false,
      createdAt: T(1),
    });

    await service.providers.upsertModel({
      id: "model-b",
      profileId: "profile-a",
      modelId: "second",
      isDefault: true,
      createdAt: T(2),
    });

    await service.providers.upsertModel({
      id: "model-a",
      profileId: "profile-a",
      modelId: "first",
      isDefault: true,
      createdAt: T(3),
    });

    expect((await service.providers.listModels("profile-a")).filter((model) => model.isDefault)).toEqual([expect.objectContaining({ id: "model-a" })]);

    await service.providers.setDefaultModel("model-b");
    expect((await service.providers.listModels("profile-a")).filter((model) => model.isDefault)).toEqual([expect.objectContaining({ id: "model-b" })]);
  });

  it("rejects a model for an unknown profile without relying on FK enforcement", async () => {
    const service = await readyService();

    await expect(service.providers.upsertModel({
      id: "model-x",
      profileId: "no-such-profile",
      modelId: "m",
    })).rejects.toMatchObject({ code: "db.constraint" });
  });

  it("removes a profile with its models without FK enforcement", async () => {
    // FK enforcement is disabled so the explicit child delete, not `ON DELETE CASCADE`, must do the work.
    const bridge = new MockNativeBridge();
    const service = await readyService(bridge);
    await bridge.execute("PRAGMA foreign_keys = OFF");

    await service.providers.upsertProfile({
      id: "profile-1",
      name: "Local",
      providerType: "local",
      baseUrl: "http://localhost:11434",
      updatedAt: T(1),
    });

    await service.providers.upsertModel({
      id: "model-1",
      profileId: "profile-1",
      modelId: "m",
    });

    await service.providers.removeProfile("profile-1");

    expect(await service.providers.getProfile("profile-1")).toBeNull();
    expect(await service.providers.listModels("profile-1")).toEqual([]);
  });
});
