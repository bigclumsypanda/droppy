export interface WebSearchResult
{
  readonly title: string;
  readonly url: string;
  readonly snippet: string;
}

export interface WebSearchAnswer
{
  readonly results: readonly WebSearchResult[];
  /** The engines whose pages were read (their results, or their real "nothing found"). */
  readonly answeredBy: readonly string[];
  readonly note: string | null;
  /** No engine could be asked (all refused or failed): the search did not happen. */
  readonly unavailable: boolean;
}
