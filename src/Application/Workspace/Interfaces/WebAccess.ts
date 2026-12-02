import type { WebPage } from "./WebPage";
import type { WebSearchAnswer } from "./WebSearchAnswer";

export interface WebAccess
{
  /** When no engine could be asked, the answer says so; it does not throw. */
  search(query: string, count: number, signal?: AbortSignal): Promise<WebSearchAnswer>;
  read(url: string, signal?: AbortSignal): Promise<WebPage>;
  download(url: string, signal?: AbortSignal): Promise<{ readonly bytes: Uint8Array; readonly contentType: string }>;
}
