export interface AcpCustomAgent
{
  /** `custom-…`, never one of the registry's ids. */
  readonly id: string;
  readonly name: string;
  /** By name on the PATH or an absolute path. */
  readonly command: string;
  readonly args: readonly string[];
  readonly env: Readonly<Record<string, string>>;
  readonly updatedAt: string;
}
