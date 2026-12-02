/** What the user does to Droppy that Droppy is told of. */
export interface InteractionPreference
{
  readonly tripleClick: boolean;
  readonly moved: boolean;
  readonly shaken: boolean;
  readonly resized: boolean;
}
