import type { AppliedMigrationRecord } from "./AppliedMigrationRecord";

export interface SchemaRepository
{
  /** Ascending. */
  listAppliedMigrations(): Promise<readonly AppliedMigrationRecord[]>;
  /** 0 when the store is fresh. */
  getCurrentVersion(): Promise<number>;
}
