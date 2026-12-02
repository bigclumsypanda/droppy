/**
 * Rules:
 * - Each migration and its bookkeeping row run in one transaction.
 * - The database is a local index, never a project's canonical copy, and holds no secret values (credentials live in
 *   Stronghold); file bytes are kept natively by hash (`file_store.*`).
 * - Timestamps are ISO-8601 UTC strings; recents sort by `opened_at DESC`.
 * - The chain is append-only: never edit, reorder or squash a migration that has run; a schema change is a new
 *   `version: N + 1` step.
 */

import type { Migration } from "../Interfaces/Migration";

/**
 * Created by the runner before any migration; each applied migration is recorded in its own transaction, so a crash
 * rolls back both the schema change and the row.
 */
export const SCHEMA_MIGRATIONS_BOOTSTRAP_SQL = `
CREATE TABLE IF NOT EXISTS schema_migrations (
  version INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  applied_at TEXT NOT NULL
);
`;

export const MIGRATIONS: readonly Migration[] = [
  {
    version: 1,
    name:
      "Droppy baseline: projects (folders, in the user's order, each of one runtime) with their agent configuration and file library, project chats with attachment sources, providers with discovery cache, shared agent library",
    up: [
      {
        // `agent_configuration` and `files` are JSON (`ProjectAgentConfiguration`, `WorkspaceFile[]`); `revision` grows on
        // every change and is what agents compare. `folder` null: the home directory; `position` null: after the ordered
        // ones, newest first. `runtime`: Droppy's own agent (`pi`) or ACP mode (`acp`), each with its own chats and home scope.
        sql: `
        CREATE TABLE projects (
          id TEXT PRIMARY KEY,
          name TEXT NOT NULL,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL,
          opened_at TEXT,
          revision INTEGER NOT NULL DEFAULT 0,
          agent_configuration TEXT NOT NULL,
          files TEXT NOT NULL DEFAULT '[]',
          cover_file_id TEXT,
          folder TEXT,
          position INTEGER,
          runtime TEXT NOT NULL DEFAULT 'pi'
        );
      `,
      },
      { sql: `CREATE INDEX idx_projects_opened_at ON projects(opened_at DESC);` },
      {
        sql: `
        CREATE TABLE preferences (
          key TEXT PRIMARY KEY,
          value TEXT NOT NULL,
          updated_at TEXT NOT NULL
        );
      `,
      },
      {
        sql: `
        CREATE TABLE chat_sessions (
          id TEXT PRIMARY KEY,
          title TEXT NOT NULL DEFAULT '',
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL,
          project_id TEXT,
          archived_scope TEXT
        );
      `,
      },
      { sql: `CREATE INDEX idx_chat_sessions_project ON chat_sessions(project_id);` },
      {
        sql: `
        CREATE TABLE chat_messages (
          id TEXT PRIMARY KEY,
          session_id TEXT NOT NULL REFERENCES chat_sessions(id) ON DELETE CASCADE,
          role TEXT NOT NULL CHECK (role IN ('user', 'assistant', 'tool')),
          content TEXT NOT NULL,
          created_at TEXT NOT NULL
        );
      `,
      },
      { sql: `CREATE INDEX idx_chat_messages_session ON chat_messages(session_id, created_at);` },
      {
        sql: `
        CREATE TABLE chat_tool_events (
          id TEXT PRIMARY KEY,
          message_id TEXT NOT NULL REFERENCES chat_messages(id) ON DELETE CASCADE,
          tool_name TEXT NOT NULL,
          args TEXT,
          result TEXT,
          created_at TEXT NOT NULL
        );
      `,
      },
      { sql: `CREATE INDEX idx_chat_tool_events_message ON chat_tool_events(message_id);` },
      {
        // Kept out of `chat_messages`: a transcript row carries only bounded
        // thumbnails and model derivatives, so listing a chat never loads
        // megabytes of pictures the agent may never place.
        sql: `
        CREATE TABLE chat_attachment_sources (
          session_id TEXT NOT NULL REFERENCES chat_sessions(id) ON DELETE CASCADE,
          attachment_id TEXT NOT NULL,
          kind TEXT NOT NULL CHECK (kind IN ('raster', 'svg')),
          media_type TEXT NOT NULL,
          width INTEGER NOT NULL,
          height INTEGER NOT NULL,
          data TEXT NOT NULL,
          created_at TEXT NOT NULL,
          PRIMARY KEY (session_id, attachment_id)
        );
      `,
      },
      {
        sql: `
        CREATE TABLE provider_profiles (
          id TEXT PRIMARY KEY,
          name TEXT NOT NULL,
          provider_type TEXT NOT NULL CHECK (
            provider_type IN ('openai', 'anthropic', 'google', 'codex', 'openai-compatible', 'local')
          ),
          base_url TEXT NOT NULL,
          is_default INTEGER NOT NULL DEFAULT 0,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL
        );
      `,
      },
      {
        sql: `
        CREATE TABLE provider_models (
          id TEXT PRIMARY KEY,
          profile_id TEXT NOT NULL REFERENCES provider_profiles(id) ON DELETE CASCADE,
          model_id TEXT NOT NULL,
          display_name TEXT,
          context_window INTEGER,
          is_default INTEGER NOT NULL DEFAULT 0,
          created_at TEXT NOT NULL,
          source TEXT NOT NULL DEFAULT 'discovered',
          raw_model_id TEXT,
          discovery_status TEXT NOT NULL DEFAULT 'current',
          owner TEXT,
          metadata_json TEXT,
          capabilities_json TEXT,
          capability_source TEXT NOT NULL DEFAULT 'default',
          discovered_at TEXT,
          last_seen_at TEXT,
          automatic_capabilities_json TEXT,
          capability_overrides_json TEXT,
          capability_provenance_json TEXT,
          capability_last_verified_at TEXT,
          reasoning_json TEXT,
          UNIQUE (profile_id, model_id)
        );
      `,
      },
      { sql: `CREATE INDEX idx_provider_models_profile ON provider_models(profile_id);` },
      { sql: `CREATE INDEX idx_provider_models_discovery_status ON provider_models(profile_id, discovery_status);` },
      {
        sql: `
        CREATE UNIQUE INDEX idx_provider_profiles_one_default
        ON provider_profiles(is_default)
        WHERE is_default = 1;
      `,
      },
      {
        sql: `
        CREATE UNIQUE INDEX idx_provider_models_one_default_per_profile
        ON provider_models(profile_id)
        WHERE is_default = 1;
      `,
      },
      {
        sql: `
        CREATE TABLE provider_model_cache (
          profile_id TEXT PRIMARY KEY REFERENCES provider_profiles(id) ON DELETE CASCADE,
          status TEXT NOT NULL DEFAULT 'never',
          last_attempted_at TEXT,
          last_refreshed_at TEXT,
          error_code TEXT,
          error_message TEXT,
          model_count INTEGER NOT NULL DEFAULT 0
        );
      `,
      },
      {
        // `value` is the entry's JSON document (a project file's shape), so library and project entries share one codec.
        // Secrets never land here: an MCP server keeps only its secure-store reference. `acp`: ACP agents the user added by hand.
        sql: `
        CREATE TABLE agent_library (
          kind TEXT NOT NULL CHECK (kind IN ('skill', 'mcp', 'acp')),
          id TEXT NOT NULL,
          value TEXT NOT NULL,
          updated_at TEXT NOT NULL,
          PRIMARY KEY (kind, id)
        );
      `,
      },
    ],
  },
  {
    version: 2,
    name: "Companion presets: a chat wears a built-in preset or its own one, kept here under the chat's id",
    up: [
      {
        // A chat's own preset, `id` = the chat's id; `look` and `persona` are JSON (`CompanionLook`, `CompanionPersona`),
        // read leniently by `CompanionPresetCodec`. Built-in presets live in code (`BUILT_IN_COMPANION_PRESETS`).
        sql: `
        CREATE TABLE companion_presets (
          id TEXT PRIMARY KEY,
          name TEXT NOT NULL,
          look TEXT NOT NULL,
          persona TEXT NOT NULL,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL
        );
      `,
      },
      {
        // Null, as every chat begun before this step: the companion of the Droppy page. Else a built-in preset's id, or
        // `custom`: the chat's own row above. An unknown value reads as null.
        sql: `ALTER TABLE chat_sessions ADD COLUMN companion_preset_id TEXT;`,
      },
    ],
  },
];

export const CURRENT_SCHEMA_VERSION: number = MIGRATIONS[MIGRATIONS.length - 1]!.version;
