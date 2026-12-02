import type { WebSearchAnswer, WebSearchResult } from "@/Application/Workspace/Interfaces/WebSearchAnswer";

import { WEB_SEARCH_CONFIG } from "../Config/WebReaderConfig";
import type { SearchEngine } from "../Interfaces/SearchEngine";
import type { EngineOutcome } from "../Types/EngineOutcome";

/**
 * Engines are asked in turn, never all at once (each asked often is soon refused): the next joins when the first
 * fails, finds too little or only weak results, or is slow. A refusing engine rests, longer each time; a partial
 * source (an encyclopedia) is asked only when no web engine answered. The same query asked twice at once is asked
 * once. Every engine refusing is an answer that says so, not an error the agent would repeat.
 */
export class WebSearch
{
  private readonly engines: readonly SearchEngine[];
  private readonly now: () => number;
  private readonly rests = new Map<string, { until: number; next: number }>();
  private readonly answers = new Map<string, { readonly at: number; readonly answer: WebSearchAnswer }>();
  private readonly asking = new Map<string, Promise<WebSearchAnswer>>();

  constructor(engines: readonly SearchEngine[], now: () => number = Date.now)
  {
    this.engines = engines;
    this.now = now;
  }

  async search(query: string, count: number, signal?: AbortSignal): Promise<WebSearchAnswer>
  {
    const key = `${count}\u0000${query.trim().toLowerCase()}`;
    const kept = this.answers.get(key);

    if (kept !== undefined && this.now() - kept.at < WEB_SEARCH_CONFIG.cacheMs) {
      return kept.answer;
    }

    const running = this.asking.get(key);

    if (running !== undefined) {
      return running;
    }

    const asked = this.ask(query, count, signal).finally(() => this.asking.delete(key));
    this.asking.set(key, asked);
    const answer = await asked;

    if (!answer.unavailable) {
      this.answers.set(key, { at: this.now(), answer });

      while (this.answers.size > WEB_SEARCH_CONFIG.cachedAnswers) {
        this.answers.delete(this.answers.keys().next().value!);
      }
    }

    return answer;
  }

  private async ask(query: string, count: number, signal?: AbortSignal): Promise<WebSearchAnswer>
  {
    const results: WebSearchResult[] = [];
    // Kept, after the relevant ones.
    const weak: WebSearchResult[] = [];
    const answeredBy: string[] = [];
    const refused: string[] = [];
    const web = this.engines.filter((engine) => !engine.partial);
    const partial = this.engines.filter((engine) => engine.partial);
    let next = 0;
    const pending = new Map<SearchEngine, Promise<{ readonly engine: SearchEngine; readonly outcome: EngineOutcome }>>();

    const start = (): boolean => {
      while (next < web.length) {
        const engine = web[next++]!;

        if (this.resting(engine)) {
          refused.push(`${engine.name}: resting after a refusal`);

          continue;
        }

        pending.set(engine, this.one(engine, query, count, signal).then((outcome) => ({ engine, outcome })));

        return true;
      }

      return false;
    };

    start();

    while (pending.size > 0 && results.length < count) {
      if (signal?.aborted === true) {
        throw new Error("the search was stopped");
      }

      // The first to answer, or a moment's patience after which the next engine joins.
      let timer: ReturnType<typeof setTimeout> | undefined;

      const hedge = new Promise<null>((resolve) => {
        timer = setTimeout(() => resolve(null), WEB_SEARCH_CONFIG.hedgeAfterMs);
      });

      const first = await Promise.race([...pending.values(), hedge]);

      clearTimeout(timer);

      if (first === null) {
        start();

        continue;
      }

      pending.delete(first.engine);
      const { engine, outcome } = first;

      if (outcome.kind === "refused") {
        refused.push(`${engine.name}: ${outcome.reason}`);
        this.rest(engine, outcome.retryAfterMs);
      } else {
        this.rests.delete(engine.name);
        answeredBy.push(engine.name);
        const found = outcome.kind === "results" ? outcome.results : [];

        WebSearch.merge(WebSearch.coverage(query, found) < WEB_SEARCH_CONFIG.weakCoverage ? weak : results, found, count);
      }

      if (pending.size === 0 && results.length < Math.min(count, WEB_SEARCH_CONFIG.enough)) {
        start();
      }
    }

    if (answeredBy.length > 0) {
      WebSearch.merge(results, weak, count);

      return { results, answeredBy, note: null, unavailable: false };
    }

    // No web engine answered: an encyclopedia is better than nothing.
    for (const engine of partial) {
      const outcome = await this.one(engine, query, count, signal);

      if (outcome.kind === "results") {
        return {
          results: outcome.results.slice(0, count),
          answeredBy: [engine.name],
          note: `Only ${engine.name} answered; the web search engines refused (${refused.join("; ")}). These are encyclopedia articles, not the web.`,
          unavailable: false,
        };
      }
    }

    return {
      results: [],
      answeredBy: [],
      note: `Web search is unavailable right now: every search engine refused (${refused.join("; ")}). Read a page you know the address of with web_fetch, or tell the user.`,
      unavailable: true,
    };
  }

  /** A timeout or a failed connection is a refusal. */
  private async one(engine: SearchEngine, query: string, count: number, signal?: AbortSignal): Promise<EngineOutcome>
  {
    const timeout = new AbortController();
    const stop = (): void => timeout.abort();
    const timer = setTimeout(stop, WEB_SEARCH_CONFIG.engineTimeoutMs);
    signal?.addEventListener("abort", stop, { once: true });

    try {
      return await engine.search(query, count, timeout.signal);
    } catch (error) {
      const said = error instanceof Error ? error.message : String(error);

      return { kind: "refused", reason: timeout.signal.aborted && signal?.aborted !== true ? "no answer in time" : said };
    } finally {
      clearTimeout(timer);
      signal?.removeEventListener("abort", stop);
    }
  }

  private resting(engine: SearchEngine): boolean
  {
    return (this.rests.get(engine.name)?.until ?? 0) > this.now();
  }

  /** As long as it asked, or longer each time. */
  private rest(engine: SearchEngine, asked: number | undefined): void
  {
    const { first, most } = WEB_SEARCH_CONFIG.restMs;
    const span = Math.min(most, asked ?? this.rests.get(engine.name)?.next ?? first);

    this.rests.set(engine.name, { until: this.now() + span, next: Math.min(most, span * 2) });
  }

  /**
   * The average share of the query's words in each result's title, snippet and address; 0 when one of its words is in
   * none. Words match by stem (endings change with form in many languages); the commonest small words do not count.
   */
  static coverage(query: string, results: readonly WebSearchResult[]): number
  {
    const stems = query.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter((word) => word.length >= 3 && !WEB_SEARCH_CONFIG.commonWords.has(word)).map((word) =>
      word.slice(0, Math.max(4, word.length - 2))
    );

    if (results.length === 0 || stems.length === 0) {
      return 1;
    }

    const texts = results.map((result) => `${result.title} ${result.snippet} ${result.url}`.toLowerCase());

    if (stems.some((stem) => texts.every((text) => !text.includes(stem)))) {
      return 0;
    }

    return texts.reduce((sum, text) => sum + stems.filter((stem) => text.includes(stem)).length / stems.length, 0) / texts.length;
  }

  /** The same address without its fragment or tracking parameters counts as seen. */
  private static merge(into: WebSearchResult[], found: readonly WebSearchResult[], count: number): void
  {
    const seen = new Set(into.map((result) => WebSearch.key(result.url)));

    for (const result of found) {
      const key = WebSearch.key(result.url);

      if (into.length >= count) {
        return;
      }

      if (!seen.has(key)) {
        seen.add(key);
        into.push(result);
      }
    }
  }

  private static key(url: string): string
  {
    try {
      const parsed = new URL(url);
      parsed.hash = "";

      for (const name of [...parsed.searchParams.keys()]) {
        if (/^(?:utm_\w+|fbclid|gclid|msclkid|ref|ref_src)$/iu.test(name)) {
          parsed.searchParams.delete(name);
        }
      }

      return `${parsed.hostname.replace(/^www\./u, "").toLowerCase()}${parsed.pathname.replace(/\/$/u, "")}${parsed.search}`;
    } catch {
      return url;
    }
  }
}
