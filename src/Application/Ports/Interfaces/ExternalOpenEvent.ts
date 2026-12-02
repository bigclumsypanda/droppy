/** Raw OS arguments and cwd: untrusted. */
export interface ExternalOpenEvent
{
  readonly args: readonly string[];
  readonly cwd: string;
}
