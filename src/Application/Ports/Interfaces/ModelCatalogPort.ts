import type { ModelCatalogRequest } from "@/Application/Ports/Interfaces/ModelCatalogRequest";
import type { ModelCatalogResponse } from "@/Application/Ports/Interfaces/ModelCatalogResponse";

/**
 * Only the native HTTP adapter implements it: a plain browser skips catalog enrichment rather than use a webview
 * `fetch` the strict CSP forbids.
 */
export interface ModelCatalogPort
{
  fetchCatalog(request: ModelCatalogRequest): Promise<ModelCatalogResponse>;
}
