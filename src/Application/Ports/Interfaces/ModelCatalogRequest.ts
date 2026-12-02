/** `etag` from the previous successful response; null on a cold load. */
export interface ModelCatalogRequest
{
  readonly etag: string | null;
  readonly signal: AbortSignal;
}
