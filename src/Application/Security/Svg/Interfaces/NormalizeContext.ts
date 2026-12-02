export interface NormalizeContext
{
  /** Duplicates are renamed; the first occurrence wins. */
  readonly ids: Map<string, string>;
  /** Duplicates are fatal. */
  readonly managedIds: Map<string, string>;
  /**
   * Every `id`/`data-droppy-id` of the raw input: a duplicate is renamed around this set, so the rename never steals an id
   * a later element owns (nor redirects a `url(#…)` reference to the wrong element).
   */
  readonly reserved: ReadonlySet<string>;
}
