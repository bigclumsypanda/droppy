import { describe, expect, it } from "vitest";

import { CURRENT_SCHEMA_VERSION, MIGRATIONS, SCHEMA_MIGRATIONS_BOOTSTRAP_SQL } from "@/Application/Persistence/Config/Migrations";
import { MigrationRunner } from "@/Application/Persistence/Migrations/MigrationRunner";
import type { DatabasePort } from "@/Application/Ports/Interfaces/DatabasePort";
import type { SqlRow } from "@/Application/Ports/Types/SqlRow";
import { MockNativeBridge } from "@/Infrastructure/Native/Mock/Models/MockNativeBridge";

function freshBridge(): MockNativeBridge
{
  return new MockNativeBridge();
}

async function tableNames(bridge: DatabasePort): Promise<string[]>
{
  const rows = await bridge.select(`SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name`);

  return rows.map((row: SqlRow) => String(row["name"]));
}

describe("MigrationRunner.run", () => {
  it("creates the full schema on a fresh database", async () => {
    const bridge = freshBridge();
    const outcome = await MigrationRunner.run(bridge);

    expect(outcome.status).toBe("ok");
    expect(outcome.schemaVersion).toBe(CURRENT_SCHEMA_VERSION);
    expect(outcome.applied).toEqual(MIGRATIONS.map((migration) => migration.version));

    const tables = await tableNames(bridge);

    // Projects are rows here, no project files or recents.
    expect(tables).toEqual([
      "agent_library",
      "chat_attachment_sources",
      "chat_messages",
      "chat_sessions",
      "chat_tool_events",
      "companion_presets",
      "preferences",
      "projects",
      "provider_model_cache",
      "provider_models",
      "provider_profiles",
      "schema_migrations",
    ]);

    const applied = await bridge.select("SELECT version FROM schema_migrations ORDER BY version");
    expect(applied.map((row) => Number(row["version"]))).toEqual(MIGRATIONS.map((migration) => migration.version));
  });

  it("stores provider kinds including codex while preserving existing rows", async () => {
    const bridge = freshBridge();
    await MigrationRunner.run(bridge);

    await bridge.execute("INSERT INTO provider_profiles (id, name, provider_type, base_url, is_default, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)", [
      "profile-anthropic",
      "Anthropic",
      "anthropic",
      "https://api.anthropic.com",
      0,
      "2026-01-01T00:00:00.000Z",
      "2026-01-01T00:00:00.000Z",
    ]);

    await bridge.execute("INSERT INTO provider_profiles (id, name, provider_type, base_url, is_default, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)", [
      "profile-codex",
      "ChatGPT",
      "codex",
      "https://chatgpt.com/backend-api",
      0,
      "2026-01-01T00:00:00.000Z",
      "2026-01-01T00:00:00.000Z",
    ]);

    await expect(bridge.execute("INSERT INTO provider_profiles (id, name, provider_type, base_url, is_default, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)", [
      "profile-bad",
      "Bad",
      "unknown-kind",
      "https://example.com",
      0,
      "2026-01-01T00:00:00.000Z",
      "2026-01-01T00:00:00.000Z",
    ])).rejects.toThrow();

    const rows = await bridge.select("SELECT id, provider_type FROM provider_profiles ORDER BY id");

    expect(rows.map((row) => [row["id"], row["provider_type"]])).toEqual([
      ["profile-anthropic", "anthropic"],
      ["profile-codex", "codex"],
    ]);

    // The baseline schema must not leave dangling foreign keys behind: the
    // cache table keeps working against the profile table.
    expect(await bridge.select("PRAGMA foreign_key_check")).toEqual([]);

    await bridge.execute("INSERT INTO provider_model_cache (profile_id, status, last_attempted_at, last_refreshed_at, error_code, error_message, model_count) VALUES (?, ?, ?, ?, ?, ?, ?)", [
      "profile-codex",
      "success",
      "2026-01-01T00:00:00.000Z",
      "2026-01-01T00:00:00.000Z",
      null,
      null,
      3,
    ]);

    const cache = await bridge.select("SELECT status, model_count FROM provider_model_cache WHERE profile_id = ?", ["profile-codex"]);
    expect(cache.map((row) => [row["status"], row["model_count"]])).toEqual([["success", 3]]);
  });

  it("is idempotent on an already-current database", async () => {
    const bridge = freshBridge();
    await MigrationRunner.run(bridge);
    const again = await MigrationRunner.run(bridge);

    expect(again.status).toBe("ok");
    expect(again.applied).toEqual([]);
  });

  it("applies each migration atomically together with its bookkeeping row", async () => {
    const bridge = freshBridge();
    await bridge.execute(SCHEMA_MIGRATIONS_BOOTSTRAP_SQL);
    // A core baseline table with the wrong shape: the statement fails after earlier DDL succeeded, so the transaction
    // must roll all of it back.
    await bridge.execute("CREATE TABLE preferences (wrong_shape TEXT NOT NULL)");

    await expect(MigrationRunner.run(bridge)).rejects.toThrow();

    const rows = await bridge.select("SELECT COUNT(*) AS count FROM schema_migrations");
    expect(Number(rows[0]?.["count"])).toBe(0);
    expect(await tableNames(bridge)).toEqual(["preferences", "schema_migrations"]);
  });

  it("refuses to downgrade an unknown future schema version", async () => {
    const bridge = freshBridge();
    await bridge.execute(SCHEMA_MIGRATIONS_BOOTSTRAP_SQL);
    await bridge.execute("INSERT INTO schema_migrations (version, name, applied_at) VALUES (?, ?, ?)", [99, "future", "2026-09-04T00:00:00.000Z"]);

    const outcome = await MigrationRunner.run(bridge);

    expect(outcome.status).toBe("future");
    expect(outcome.schemaVersion).toBe(99);
    expect(outcome.detail).toContain("newer than this build supports");
    expect(outcome.applied).toEqual([]);
  });

  it("reports inconsistent bookkeeping (tampered version) as a diagnosable failure", async () => {
    const bridge = freshBridge();
    await bridge.execute(SCHEMA_MIGRATIONS_BOOTSTRAP_SQL);
    // Version 0 is an impossible state for a clean install.
    await bridge.execute("INSERT INTO schema_migrations (version, name, applied_at) VALUES (?, ?, ?)", [0, "tampered", "2026-09-04T00:00:00.000Z"]);

    const outcome = await MigrationRunner.run(bridge);

    expect(outcome.status).toBe("failed");
    expect(outcome.detail).toContain("inconsistent");
    expect(outcome.applied).toEqual([]);
  });
});
