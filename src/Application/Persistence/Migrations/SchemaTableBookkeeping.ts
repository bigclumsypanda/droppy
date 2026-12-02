import type { DatabaseStep } from "@/Application/Ports/Interfaces/DatabaseStep";

import { SCHEMA_MIGRATIONS_BOOTSTRAP_SQL } from "../Config/Migrations";
import type { Migration } from "../Interfaces/Migration";
import type { MigrationBookkeeping } from "../Interfaces/MigrationBookkeeping";
import type { MigrationTarget } from "../Interfaces/MigrationTarget";

export class SchemaTableBookkeeping implements MigrationBookkeeping
{
  async appliedVersions(target: MigrationTarget): Promise<number[]>
  {
    // Idempotent single statement, atomic by itself.
    await target.execute(SCHEMA_MIGRATIONS_BOOTSTRAP_SQL);

    const rows = await target.select("SELECT version FROM schema_migrations ORDER BY version ASC");

    return rows.map((row) => Number(row["version"]));
  }

  record(migration: Migration): DatabaseStep
  {
    return {
      sql: "INSERT INTO schema_migrations (version, name, applied_at) VALUES (?, ?, ?)",
      params: [migration.version, migration.name, new Date().toISOString()],
    };
  }
}
