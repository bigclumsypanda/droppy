export interface ContextUse
{
  /** 0..1. */
  readonly load: number;
  /** As the provider reported, or estimated before it has. */
  readonly used: number;
  /** null when the model does not tell it. */
  readonly window: number | null;
}
