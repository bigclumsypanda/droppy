import type { PersistenceState } from "./PersistenceState";
import type { Repositories } from "./Repositories";

export interface DatabaseService extends Repositories
{
  readonly state: PersistenceState;
  /** Never throws: returns the resulting state. */
  init(): Promise<PersistenceState>;
  close(): Promise<void>;
  subscribe(listener: () => void): () => void;
}
