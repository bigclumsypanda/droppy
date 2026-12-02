import type { WorkspacePort } from "@/Application/Ports/Interfaces/WorkspacePort";
import type { WebSearchResult } from "@/Application/Workspace/Interfaces/WebSearchAnswer";

import type { SearchEngine } from "../../Interfaces/SearchEngine";
import type { EngineOutcome } from "../../Types/EngineOutcome";
import { SearchPage } from "../SearchPage";

/**
 * `.algo` blocks: a title link, `.compText`. Links go through `r.search.yahoo.com`, the real address URL-encoded
 * between `/RU=` and `/RK=`.
 */
export class YahooEngine implements SearchEngine
{
  readonly name = "Yahoo";
  readonly partial = false;
  private readonly port: Pick<WorkspacePort, "webFetch">;

  constructor(port: Pick<WorkspacePort, "webFetch">)
  {
    this.port = port;
  }

  async search(query: string, count: number, signal: AbortSignal): Promise<EngineOutcome>
  {
    const url = new URL("https://search.yahoo.com/search");
    url.searchParams.set("p", query);
    const page = await SearchPage.load(this.port, url.toString(), signal);

    if (!(page instanceof Document)) {
      return page;
    }

    return YahooEngine.read(page, count);
  }

  static read(page: Document, count: number): EngineOutcome
  {
    const results: WebSearchResult[] = [];

    for (const block of page.querySelectorAll(".algo")) {
      const link = block.querySelector<HTMLAnchorElement>("h3 a") ?? block.querySelector<HTMLAnchorElement>("a");
      const target = YahooEngine.target(link?.getAttribute("href") ?? null);

      if (link === null || target === null || results.some((known) => known.url === target)) {
        continue;
      }

      // The title link also holds the site's address in a span of its own: the heading's own words are the title.
      const heading = block.querySelector("h3");
      const title = (heading?.querySelector("a")?.getAttribute("aria-label") ?? heading?.lastChild?.textContent ?? link.textContent).trim();
      const snippet = block.querySelector(".compText")?.textContent ?? "";

      results.push({ title: title === "" ? link.textContent.trim() : title, url: target, snippet: snippet.replace(/\s+/gu, " ").trim() });

      if (results.length >= count) {
        break;
      }
    }

    if (results.length > 0) {
      return { kind: "results", results };
    }

    const said = page.body.textContent;

    return /we did not find results|no results found/iu.test(said) ? { kind: "empty" } : SearchPage.unread(page);
  }

  private static target(href: string | null): string | null
  {
    if (href === null) {
      return null;
    }

    try {
      const link = new URL(href, "https://search.yahoo.com/");

      if (link.hostname === "r.search.yahoo.com") {
        const wrapped = /\/RU=([^/]+)\//u.exec(link.pathname)?.[1];

        return wrapped === undefined ? null : SearchPage.web(decodeURIComponent(wrapped));
      }

      // Yahoo's own pages (more results, its other searches) are not results.
      return link.hostname.endsWith("yahoo.com") ? null : SearchPage.web(link.toString());
    } catch {
      return null;
    }
  }
}
