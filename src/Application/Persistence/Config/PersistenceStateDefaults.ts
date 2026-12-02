import type { PersistenceState } from "../Interfaces/PersistenceState";

export const UNINITIALIZED_PERSISTENCE_STATE: PersistenceState = {
  kind: "unavailable",
  schemaVersion: 0,
  writable: false,
  detail: "the persistence service has not been initialized; call init() first",
};

/** Appended to every degraded/unavailable detail so the user never mistakes
 * index problems for lost files. */
export const PERSISTENCE_RECOVERY_NOTE = "Project files are unaffected: they are kept outside the index. Chats, recent projects and settings live in the index and need it to open again.";
