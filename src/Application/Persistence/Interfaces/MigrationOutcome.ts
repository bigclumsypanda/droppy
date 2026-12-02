import type { MigrationStatus } from "../Types/MigrationStatus";

export interface MigrationOutcome
{
  readonly status: MigrationStatus;
  readonly schemaVersion: number;
  /** Versions applied during this run (empty when there was nothing to do). */
  readonly applied: readonly number[];
  /** For `future`/`failed` outcomes. */
  readonly detail?: string;
}
