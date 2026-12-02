export interface ChatToolEventRecord
{
  readonly id: string;
  readonly messageId: string;
  readonly toolName: string;
  /** JSON; untrusted. */
  readonly args: string | null;
  /** JSON; untrusted. */
  readonly result: string | null;
  readonly createdAt: string;
}
