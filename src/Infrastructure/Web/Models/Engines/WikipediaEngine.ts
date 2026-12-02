import type { WorkspacePort } from "@/Application/Ports/Interfaces/WorkspacePort";

import { WEB_READER_CONFIG } from "../../Config/WebReaderConfig";
import type { SearchEngine } from "../../Interfaces/SearchEngine";
import type { EngineOutcome } from "../../Types/EngineOutcome";

/** A query in Cyrillic asks the Russian Wikipedia, any other the English one. */
export class WikipediaEngine implements SearchEngine
{
  readonly name = "Wikipedia";
  readonly partial = true;
  private readonly port: Pick<WorkspacePort, "webFetch">;

  constructor(port: Pick<WorkspacePort, "webFetch">)
  {
    this.port = port;
  }

  async search(query: string, count: number, signal: AbortSignal): Promise<EngineOutcome>
  {
    const host = /\p{Script=Cyrillic}/u.test(query) ? "ru.wikipedia.org" : "en.wikipedia.org";
    const url = new URL(`https://${host}/w/api.php`);

    for (const [key, value] of Object.entries({ action: "query", list: "search", format: "json", srlimit: String(count), srsearch: query })) {
      url.searchParams.set(key, value);
    }

    const response = await this.port.webFetch(url.toString(), { headers: { "User-Agent": WEB_READER_CONFIG.userAgent, Accept: "application/json" }, signal });

    if (!response.ok) {
      return { kind: "refused", reason: `HTTP ${response.status}` };
    }

    const body = await response.json() as { query?: { search?: { title?: unknown; snippet?: unknown }[] } };
    const found = body.query?.search ?? [];

    const results = found.filter((item): item is { title: string; snippet: string } => typeof item.title === "string" && typeof item.snippet === "string").map((item) => ({
      title: item.title,
      url: `https://${host}/wiki/${encodeURIComponent(item.title.replace(/ /gu, "_"))}`,
      snippet: new DOMParser().parseFromString(item.snippet, "text/html").body.textContent.trim(),
    }));

    return results.length > 0 ? { kind: "results", results } : { kind: "empty" };
  }
}
