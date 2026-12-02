/**
 * The SQLite metadata store; project file bytes live in the native file store. Feature code talks to the repositories
 * in `src/Application/Persistence`, never to this port.
 *
 * `runTransaction` is the only way to mutate several rows atomically: the native engine is a connection pool, so
 * `BEGIN`/`COMMIT` through separate `execute` calls are not safe.
 *
 * Values are `string | number | null` on purpose (numbers bind as f64; `runTransaction` keeps safe integers as
 * INTEGER). Booleans, arrays and objects must be encoded by the caller.
 */

export type SqlValue = string | number | null;
