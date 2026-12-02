/**
 * - `db.unavailable`: store not initialized or not readable
 * - `db.readonly`: degraded read-only mode (future schema etc.)
 * - `db.constraint`: unique/foreign-key/check violation, syntax
 * - `db.locked`: SQLite busy/locked
 */
export type PersistenceErrorCode = "db.unavailable" | "db.readonly" | "db.constraint" | "db.locked";
