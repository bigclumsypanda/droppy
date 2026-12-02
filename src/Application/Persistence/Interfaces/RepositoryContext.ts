import type { DatabasePort } from "@/Application/Ports/Interfaces/DatabasePort";

/**
 * The guards capture the owning service's current `PersistenceState`: an unusable store fails reads and writes with a
 * typed error; a read-only one (future schema, failed migration) fails writes.
 */
export interface RepositoryContext
{
  readonly port: DatabasePort;
  readonly assertUsable: () => void;
  readonly assertWritable: () => void;
  readonly onChanged: () => void;
}
