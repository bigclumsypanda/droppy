import type { WorkspacePort } from "@/Application/Ports/Interfaces/WorkspacePort";
import type { WebSearchResult } from "@/Application/Workspace/Interfaces/WebSearchAnswer";

import type { SearchEngine } from "../../Interfaces/SearchEngine";
import type { EngineOutcome } from "../../Types/EngineOutcome";
import { SearchPage } from "../SearchPage";

/**
 * `.result`, links wrapped in a redirect whose `uddg` parameter is the real one. It often refuses automated readers,
 * so it is asked last.
 */
export class DuckDuckGoEngine implements SearchEngine
{
  readonly name = "DuckDuckGo";
  readonly partial = false;
  private readonly port: Pick<WorkspacePort, "webFetch">;

  constructor(port: Pick<WorkspacePort, "webFetch">)
  {
    this.port = port;
  }

  async search(query: string, count: number, signal: AbortSignal): Promise<EngineOutcome>
  {
    const url = new URL("https://html.duckduckgo.com/html/");
    url.searchParams.set("q", query);
    const page = await SearchPage.load(this.port, url.toString(), signal);

    if (!(page instanceof Document)) {
      return page;
    }

    return DuckDuckGoEngine.read(page, count);
  }

  static read(page: Document, count: number): EngineOutcome
  {
    const results: WebSearchResult[] = [];

    for (const block of page.querySelectorAll(".result:not(.result--ad)")) {
      const link = block.querySelector<HTMLAnchorElement>(".result__a");
      const target = DuckDuckGoEngine.target(link?.getAttribute("href") ?? null);

      if (link === null || target === null || results.some((known) => known.url === target)) {
        continue;
      }

      results.push({ title: link.textContent.trim(), url: target, snippet: block.querySelector(".result__snippet")?.textContent.trim() ?? "" });

      if (results.length >= count) {
        break;
      }
    }

    if (results.length > 0) {
      return { kind: "results", results };
    }

    return page.querySelector(".no-results") === null ? SearchPage.unread(page) : { kind: "empty" };
  }

  private static target(href: string | null): string | null
  {
    if (href === null) {
      return null;
    }

    try {
      const link = new URL(href, "https://html.duckduckgo.com/html/");

      return SearchPage.web(link.searchParams.get("uddg") ?? link.toString());
    } catch {
      return null;
    }
  }
}
