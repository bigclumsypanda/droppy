import type { WorkspacePort } from "@/Application/Ports/Interfaces/WorkspacePort";
import type { WebSearchResult } from "@/Application/Workspace/Interfaces/WebSearchAnswer";

import type { SearchEngine } from "../../Interfaces/SearchEngine";
import type { EngineOutcome } from "../../Types/EngineOutcome";
import { SearchPage } from "../SearchPage";

/**
 * `li.b_algo`: a title link, a caption. Links go through `bing.com/ck/a`, whose `u` parameter is `a1` and the real
 * address in base64url; ads are other blocks and are not read.
 */
export class BingEngine implements SearchEngine
{
  readonly name = "Bing";
  readonly partial = false;
  private readonly port: Pick<WorkspacePort, "webFetch">;

  constructor(port: Pick<WorkspacePort, "webFetch">)
  {
    this.port = port;
  }

  async search(query: string, count: number, signal: AbortSignal): Promise<EngineOutcome>
  {
    const url = new URL("https://www.bing.com/search");
    url.searchParams.set("q", query);
    url.searchParams.set("count", String(Math.min(30, Math.max(count, 10))));
    const page = await SearchPage.load(this.port, url.toString(), signal);

    if (!(page instanceof Document)) {
      return page;
    }

    return BingEngine.read(page, count);
  }

  static read(page: Document, count: number): EngineOutcome
  {
    const results: WebSearchResult[] = [];

    for (const block of page.querySelectorAll("#b_results > li.b_algo")) {
      const link = block.querySelector<HTMLAnchorElement>("h2 a");
      const target = BingEngine.target(link?.getAttribute("href") ?? null);

      if (link === null || target === null) {
        continue;
      }

      const snippet = block.querySelector(".b_caption p, .b_lineclamp2, .b_lineclamp3, .b_lineclamp4, p")?.textContent ?? "";
      results.push({ title: link.textContent.trim(), url: target, snippet: snippet.replace(/\s+/gu, " ").trim() });

      if (results.length >= count) {
        break;
      }
    }

    if (results.length > 0) {
      return { kind: "results", results };
    }

    return page.querySelector("#b_results .b_no, .b_no") === null ? SearchPage.unread(page) : { kind: "empty" };
  }

  private static target(href: string | null): string | null
  {
    if (href === null) {
      return null;
    }

    try {
      const link = new URL(href, "https://www.bing.com/");

      if (link.hostname.endsWith("bing.com") && link.pathname === "/ck/a") {
        const wrapped = link.searchParams.get("u");

        if (wrapped === null || !wrapped.startsWith("a1")) {
          return null;
        }

        const base64 = wrapped.slice(2).replace(/-/gu, "+").replace(/_/gu, "/");
        const bytes = Uint8Array.from(atob(base64.padEnd(Math.ceil(base64.length / 4) * 4, "=")), (char) => char.charCodeAt(0));

        return SearchPage.web(new TextDecoder().decode(bytes));
      }

      return SearchPage.web(link.toString());
    } catch {
      return null;
    }
  }
}
