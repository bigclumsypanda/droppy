export interface AcpLaunch
{
  readonly command: string;
  readonly args: readonly string[];
  /** `${VAR}` is filled from Droppy's own environment. */
  readonly env: Readonly<Record<string, string>>;
}
