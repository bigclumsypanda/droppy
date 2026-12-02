import type { Migration } from "./Migration";
import type { MigrationBookkeeping } from "./MigrationBookkeeping";

/** Append-only, versions 1..n. */
export interface MigrationChain
{
  readonly migrations: readonly Migration[];
  readonly bookkeeping: MigrationBookkeeping;
}
