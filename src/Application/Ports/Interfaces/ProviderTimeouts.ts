export interface ProviderTimeouts
{
  /** When the transport supports it. */
  readonly connectMs?: number;
  /** Until response headers. */
  readonly responseMs?: number;
  /** Between stream chunks. */
  readonly streamIdleMs?: number;
  /** Headers plus the stream. */
  readonly totalMs?: number;
}
