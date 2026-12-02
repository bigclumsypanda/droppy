import type { DatabaseStep } from "@/Application/Ports/Interfaces/DatabaseStep";

import type { Migration } from "./Migration";
import type { MigrationTarget } from "./MigrationTarget";

export interface MigrationBookkeeping
{
  /** Ascending. */
  appliedVersions(target: MigrationTarget): Promise<number[]>;
  /** Runs in the same transaction that applies `migration`. */
  record(migration: Migration): DatabaseStep;
}
