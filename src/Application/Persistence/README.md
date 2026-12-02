# `src/Application/Persistence` — SQLite index repositories

**Role:** the typed, migration-backed SQLite metadata store. SQLite
holds the app's index: projects, project chats, providers, preferences and
the agent library. **It never holds the bytes of a project's files**: those
live once in the native file store (`src-tauri/src/persistence/file_store.rs`).

**Boundary:** `src/main.tsx` creates one `DatabaseService` (via
`Database/DatabaseServiceFactory.create`) for the app lifetime. React features
read it through `PersistenceProvider`/`usePersistence`; application services
receive typed repositories (`projects`, `documents`, `recents`, `thumbnails`,
`preferences`, `chat`, `providers`, `schema`) by injection. Components never
run raw SQL, construct a persistence service, or touch `DatabasePort`
directly.

**Layout:** one declaration per file, grouped by namespace — `Database/` (the
service factory), `Repositories/` (one `class XRepository` per repository plus
`RepositoriesFactory`), `Models/` (row mappers and SQL step builders),
`Migrations/` (`MigrationRunner`), `Recovery/` (recovery service and document
sink factories), `Paths/` (`IndexedPath`), `Config/` (migration data, limits
and defaults), `Interfaces/` and `Types/`.

**Native plumbing:** the Tauri SQL plugin owns the SQLite engine; the frontend
reaches it through the `DatabasePort` (`src/Application/Ports/Interfaces/DatabasePort.ts`),
implemented by `src/Infrastructure/Native/Tauri/Adapters/DatabaseAdapter.ts` (plugin
client) and `src/Infrastructure/Native/Mock/Models/MockNativeBridge.ts`
(`node:sqlite`, in-memory). Multi-row atomic
operations (migrations, project relinking, chat commits) run through the
native `db.transaction` command, because the plugin's connection pool does not
give transactional semantics across separate `execute` calls.

**Rules:**

- Stable internal IDs are identity; paths are mutable observations stored with
  forward-slash separators on every platform.
- No secret values anywhere: provider credentials live in the secure store.
- Provider URLs reject embedded credentials and credential-like query params;
  defaults are unique per profile/model scope.
- Migrations are sequential, deterministic, applied atomically, and recorded
  in `schema_migrations` in the same transaction.
- Reconciliation marks stale index rows and never deletes stored file bytes or
  unrelated user content.

**Dependency rules:** may import from `@/Domain`, `@/schemas`,
`@/Application/Ports` and `@/lib`. Persistence services never import bridge
adapters or Tauri packages; composition owns adapter selection. No direct Tauri
plugin calls from here.
