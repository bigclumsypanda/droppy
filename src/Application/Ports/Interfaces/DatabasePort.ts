import type { DatabaseInfo } from "@/Application/Ports/Interfaces/DatabaseInfo";
import type { DatabaseStep } from "@/Application/Ports/Interfaces/DatabaseStep";
import type { SqlExecResult } from "@/Application/Ports/Interfaces/SqlExecResult";
import type { SqlRow } from "@/Application/Ports/Types/SqlRow";
import type { SqlValue } from "@/Application/Ports/Types/SqlValue";

export interface DatabasePort
{
  getInfo(): Promise<DatabaseInfo>;
  /** Idempotent, lazy. */
  load(): Promise<void>;
  /** A single statement; never for multi-row atomic batches. */
  execute(sql: string, params?: readonly SqlValue[]): Promise<SqlExecResult>;
  select(sql: string, params?: readonly SqlValue[]): Promise<readonly SqlRow[]>;
  /**
   * Atomic, on one connection. Deleted data is overwritten in place; `compact` has the file give the freed room back
   * afterwards, in the background.
   */
  runTransaction(steps: readonly DatabaseStep[], options?: { readonly compact?: boolean }): Promise<void>;
  close(): Promise<void>;
}
