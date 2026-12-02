import { describe, expect, it, vi } from "vitest";

import type { WebSearchResult } from "@/Application/Workspace/Interfaces/WebSearchAnswer";
import type { SearchEngine } from "@/Infrastructure/Web/Interfaces/SearchEngine";
import { WebSearch } from "@/Infrastructure/Web/Models/WebSearch";
import type { EngineOutcome } from "@/Infrastructure/Web/Types/EngineOutcome";

// Snippets that mention the queries these tests ask, so their results count as relevant.
const result = (site: string): WebSearchResult => ({ title: site, url: `https://${site}/`, snippet: "tauri slow one two" });

function engine(name: string, answer: () => Promise<EngineOutcome>, partial = false): SearchEngine & { asked: number }
{
  const made = {
    name,
    partial,
    asked: 0,
    search: () => {
      made.asked += 1;

      return answer();
    },
  };

  return made;
}

describe("WebSearch", () => {
  it("asks the first engine alone when it answers well, and keeps the answer for the same query", async () => {
    const bing = engine("Bing", () => Promise.resolve({ kind: "results", results: ["a.com", "b.com", "c.com", "d.com", "e.com"].map(result) }));
    const yahoo = engine("Yahoo", () => Promise.resolve({ kind: "results", results: [result("z.com")] }));
    const search = new WebSearch([bing, yahoo]);

    const answer = await search.search("tauri", 5);

    expect(answer).toMatchObject({ answeredBy: ["Bing"], note: null, unavailable: false });
    expect(answer.results).toHaveLength(5);
    expect(yahoo.asked).toBe(0);

    await search.search("  Tauri ", 5);
    expect(bing.asked).toBe(1);
  });

  it("asks the next engine when one refuses, merges without repeats, and lets the refusing one rest", async () => {
    let now = 0;
    const bing = engine("Bing", () => Promise.resolve({ kind: "refused", reason: "HTTP 403" }));
    const yahoo = engine("Yahoo", () => Promise.resolve({ kind: "results", results: [result("a.com"), { ...result("a.com"), url: "https://www.a.com/#top" }, result("b.com")] }));
    const search = new WebSearch([bing, yahoo], () => now);

    const answer = await search.search("one", 8);

    expect(answer.answeredBy).toEqual(["Yahoo"]);
    expect(answer.results.map((found) => found.url)).toEqual(["https://a.com/", "https://b.com/"]);

    // Within its rest the refusing engine is not asked again.
    now = 10_000;
    await search.search("two", 8);
    expect(bing.asked).toBe(1);
  });

  it("joins the next engine when the first is slow", async () => {
    vi.useFakeTimers();

    try {
      const bing = engine("Bing", () => new Promise(() => undefined));
      const yahoo = engine("Yahoo", () => Promise.resolve({ kind: "results", results: [result("y.com")] }));
      const asked = new WebSearch([bing, yahoo]).search("slow", 1);

      await vi.advanceTimersByTimeAsync(2000);

      expect((await asked).answeredBy).toEqual(["Yahoo"]);
    } finally {
      vi.useRealTimers();
    }
  });

  it("falls back to an encyclopedia and says so, and says plainly when nothing could be asked", async () => {
    const refusing = engine("Bing", () => Promise.resolve({ kind: "refused", reason: "a bot check or consent page" }));
    const wiki = engine("Wikipedia", () => Promise.resolve({ kind: "results", results: [result("en.wikipedia.org")] }), true);

    const partial = await new WebSearch([refusing, wiki]).search("q", 5);

    expect(partial.answeredBy).toEqual(["Wikipedia"]);
    expect(partial.note).toContain("encyclopedia");

    const none = await new WebSearch([engine("Bing", () => Promise.reject(new Error("connection refused")))]).search("q", 5);

    expect(none).toMatchObject({ results: [], unavailable: true });
    expect(none.note).toContain("connection refused");
    expect(none.note).toContain("web_fetch");
  });

  it("takes a real 'nothing found' as an answer", async () => {
    const answer = await new WebSearch([engine("Bing", () => Promise.resolve({ kind: "empty" })), engine("Yahoo", () => Promise.resolve({ kind: "empty" }))]).search("zzqx", 5);

    expect(answer).toMatchObject({ results: [], answeredBy: ["Bing", "Yahoo"], unavailable: false });
  });
});

describe("WebSearch relevance", () => {
  it("asks the next engine when the first answers with pages that hardly mention the query, and puts the relevant ones first", async () => {
    const vague = engine("Bing", () => Promise.resolve({ kind: "results", results: [{ title: "Welcome to Rust", url: "https://rust-lang.org/", snippet: "A language" }] }));

    const precise = engine(
      "Yahoo",
      () => Promise.resolve({ kind: "results", results: [{ title: "select in tokio", url: "https://docs.rs/tokio/latest/tokio/macro.select.html", snippet: "Rust: cancellation of branches" }] }),
    );

    const answer = await new WebSearch([vague, precise]).search("rust tokio select macro cancellation", 8);

    expect(precise.asked).toBe(1);
    expect(answer.results.map((found) => found.url)).toEqual(["https://docs.rs/tokio/latest/tokio/macro.select.html", "https://rust-lang.org/"]);
  });

  it("measures how much of the query results mention, in any script", () => {
    expect(WebSearch.coverage("как приготовить борщ", [{ title: "Борщ: рецепт", url: "https://x.ua/", snippet: "Как приготовить настоящий борщ" }])).toBe(1);
    expect(WebSearch.coverage("tokio select cancellation", [{ title: "Rust", url: "https://rust-lang.org/", snippet: "" }])).toBe(0);
  });
});

describe("WebSearch subject words", () => {
  it("counts results that never mention the query's subject as weak, whatever generic words they share", () => {
    const junk = [{ title: "Home - MCP Java SDK", url: "https://java.sdk.example/", snippet: "the latest stable version and release date" }];

    expect(WebSearch.coverage("latest stable Rust version release date", junk)).toBe(0);
    // A word's other form still counts as it.
    expect(WebSearch.coverage("рецепт борща", [{ title: "Борщ: лучший рецепт", url: "https://x.ua/", snippet: "" }])).toBeGreaterThan(0.9);
  });
});
