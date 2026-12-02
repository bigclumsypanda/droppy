import { APP_MIGRATION_CHAIN } from "../Config/AppMigrationChain";
import type { MigrationChain } from "../Interfaces/MigrationChain";
import type { MigrationOutcome } from "../Interfaces/MigrationOutcome";
import type { MigrationTarget } from "../Interfaces/MigrationTarget";

/**
 * Sequential migration runner for a migration chain: the application index
 * database (the default, recorded in `schema_migrations`) or a project
 * database (recorded in `PRAGMA user_version`).
 *
 * Recovery policy:
 * - Fresh database: the bookkeeping is bootstrapped, then every migration
 *   runs in order.
 * - Upgrade: only migrations with `version > max(applied)` run; each is
 *   applied atomically together with its bookkeeping record, so an
 *   interrupted migration rolls back completely and the next start re-runs it.
 * - Unknown future schema: the runner refuses to downgrade or touch the
 *   database and reports a diagnosable `future` outcome — the index is simply
 *   treated as read-only until the app is upgraded.
 * - Inconsistent bookkeeping (gaps/duplicates in `schema_migrations`): the
 *   runner refuses to auto-repair and reports a diagnosable failure. This can
 *   only happen through external tampering: every applied migration is
 *   recorded in the same transaction as its schema change, so interruption
 *   alone cannot produce gaps.
 *
 * `run` never throws for recoverable conditions — every failure mode is
 * reported through `MigrationOutcome` so callers can surface a diagnosable
 * state.
 */
export class MigrationRunner
{
  static async run(port: MigrationTarget, chain: MigrationChain = APP_MIGRATION_CHAIN): Promise<MigrationOutcome>
  {
    const { migrations, bookkeeping } = chain;
    const currentVersion = migrations[migrations.length - 1]?.version ?? 0;
    const appliedVersions = await bookkeeping.appliedVersions(port);
    const maxApplied = appliedVersions.length > 0 ? Math.max(...appliedVersions) : 0;

    if (maxApplied > currentVersion) {
      return {
        status: "future",
        schemaVersion: maxApplied,
        applied: [],
        detail: `database schema version ${maxApplied} is newer than this build supports `
          + `(current ${currentVersion}); refusing to downgrade. The database is `
          + "read-only until the app is upgraded.",
      };
    }

    // The applied set must be exactly `1..maxApplied`: anything else means external tampering, since an interrupted
    // migration rolls back atomically.
    const expected = migrations.map((migration) => migration.version).filter((version) => version <= maxApplied);
    const hasDuplicates = new Set(appliedVersions).size !== appliedVersions.length;

    const lengthsMatch = appliedVersions.length === expected.length;
    const orderMatches = appliedVersions.every((version, index) => version === expected[index]);
    const hasGap = !lengthsMatch || !orderMatches;

    if (hasDuplicates || hasGap) {
      return {
        status: "failed",
        schemaVersion: maxApplied,
        applied: [],
        detail: `migration bookkeeping is inconsistent (recorded: [${appliedVersions.join(", ")}], `
          + `expected prefix: [${expected.join(", ")}]); refusing to auto-repair.`,
      };
    }

    const pending = migrations.filter((migration) => migration.version > maxApplied);
    const applied: number[] = [];

    for (const migration of pending) {
      // One transaction: a crash mid-migration leaves the database at the previous version.
      await port.runTransaction([...migration.up, bookkeeping.record(migration)]);

      applied.push(migration.version);
    }

    return { status: "ok", schemaVersion: currentVersion, applied };
  }
}
