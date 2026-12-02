export type DroppyToolOutcome = {
  readonly ok: true;
  readonly summary?: string;
  readonly previousRevision?: number;
  readonly revision?: number;
  /**
   * Forwarded to the model as the result body. Mutations leave it undefined; read tools set a JSON-serializable value
   * carrying its source revision and diagnostics, never filesystem paths.
   */
  readonly data?: unknown;
  /** The call only put something in front of the user: the turn ends once every call of its step says so. */
  readonly terminate?: boolean;
} | { readonly ok: false; readonly error: string; readonly conflict?: boolean };
