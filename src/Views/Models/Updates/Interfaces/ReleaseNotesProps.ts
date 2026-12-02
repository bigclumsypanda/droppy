export interface ReleaseNotesProps
{
  /** From the public release manifest: untrusted. */
  readonly notes: string;
  readonly onOpenLink: (url: string) => void;
}
