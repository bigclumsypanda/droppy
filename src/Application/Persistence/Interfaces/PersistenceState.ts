import type { PersistenceStateKind } from "../Types/PersistenceStateKind";

export interface PersistenceState
{
  readonly kind: PersistenceStateKind;
  /** 0 when unavailable or fresh. */
  readonly schemaVersion: number;
  /** False in degraded/unavailable modes: repository writes are refused. */
  readonly writable: boolean;
  readonly detail?: string;
}
