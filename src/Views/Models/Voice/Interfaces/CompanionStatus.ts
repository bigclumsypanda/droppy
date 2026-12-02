/** How full the context is: 0..1. */
export interface CompanionStatus
{
  readonly model: string | null;
  readonly context: number | null;
}
