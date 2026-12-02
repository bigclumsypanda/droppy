export interface SpeechInstallProgress
{
  readonly id: string;
  readonly received: number;
  /** Null when the server does not say. */
  readonly total: number | null;
  readonly unpacking: boolean;
}
