export interface SqlExecResult
{
  readonly rowsAffected: number;
  /** Null when not applicable. */
  readonly lastInsertId: number | null;
}
