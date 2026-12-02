/** JSON columns are kept as text, decoded by the project library. */
export interface ProjectRecord
{
  readonly id: string;
  readonly name: string;
  readonly createdAt: string;
  readonly updatedAt: string;
  /** Null before the first time. */
  readonly openedAt: string | null;
  readonly revision: number;
  readonly agentConfiguration: string;
  readonly files: string;
  readonly coverFileId: string | null;
  /** Absolute; null when none is set. */
  readonly folder: string | null;
  /** `pi` or `acp`; set when the project is made and never changed. */
  readonly runtime: string;
}
