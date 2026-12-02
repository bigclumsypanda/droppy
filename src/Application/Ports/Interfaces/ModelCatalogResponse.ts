/** `notModified`: the validator still matched and there is no body. */
export interface ModelCatalogResponse
{
  readonly notModified: boolean;
  readonly etag: string | null;
  readonly body: string | null;
}
