export interface WebPage
{
  readonly title: string;
  readonly markdown: string;
  readonly contentType: string;
  /** After redirects. */
  readonly url: string;
  readonly note: string | null;
}
