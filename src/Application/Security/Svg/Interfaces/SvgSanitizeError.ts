/** Fatal: the input must not be committed. */
export interface SvgSanitizeError
{
  readonly location?: string;
  readonly message: string;
}
