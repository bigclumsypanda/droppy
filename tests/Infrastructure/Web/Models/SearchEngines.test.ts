// @vitest-environment jsdom
import { describe, expect, it } from "vitest";

import { BingEngine } from "@/Infrastructure/Web/Models/Engines/BingEngine";
import { DuckDuckGoEngine } from "@/Infrastructure/Web/Models/Engines/DuckDuckGoEngine";
import { YahooEngine } from "@/Infrastructure/Web/Models/Engines/YahooEngine";

const page = (html: string): Document => new DOMParser().parseFromString(html, "text/html");
const base64url = (text: string): string => btoa(text).replace(/\+/gu, "-").replace(/\//gu, "_").replace(/=+$/u, "");

describe("search engine pages", () => {
  it("reads Bing's results and unwraps its click-tracking links", () => {
    const html = `<ol id="b_results">
      <li class="b_algo"><h2><a href="https://www.bing.com/ck/a?!&&p=x&u=a1${
      base64url("https://tauri.app/start/")
    }&ntb=1">What is Tauri?</a></h2><div class="b_caption"><p>Tauri is a framework.</p></div></li>
      <li class="b_ad"><h2><a href="https://ads.example/">An ad</a></h2></li>
      <li class="b_algo"><h2><a href="https://en.wikipedia.org/wiki/Tauri">Tauri - Wikipedia</a></h2><p>An application framework.</p></li>
    </ol>`;

    expect(BingEngine.read(page(html), 10)).toEqual({
      kind: "results",
      results: [
        { title: "What is Tauri?", url: "https://tauri.app/start/", snippet: "Tauri is a framework." },
        { title: "Tauri - Wikipedia", url: "https://en.wikipedia.org/wiki/Tauri", snippet: "An application framework." },
      ],
    });
  });

  it("tells a real 'nothing found' from a page that is not results", () => {
    expect(BingEngine.read(page(`<ol id="b_results"><li class="b_no">There are no results</li></ol>`), 10)).toEqual({ kind: "empty" });
    expect(BingEngine.read(page(`<title>Verify</title><form id="challenge-form">Please verify you are a human</form>`), 10)).toEqual({ kind: "refused", reason: "a bot check or consent page" });
    // A changed layout is not "nothing found" either.
    expect(BingEngine.read(page(`<main><div class="new-layout">something</div></main>`), 10)).toEqual({ kind: "refused", reason: "a page it could not read" });
  });

  it("reads Yahoo's results through its redirect links and leaves out its own pages", () => {
    const html = `<div id="web">
      <div class="algo"><h3><a href="https://r.search.yahoo.com/_ylt=x/RV=2/RE=1/RO=10/RU=${
      encodeURIComponent("https://docs.rs/tauri")
    }/RK=2/RS=x-">docs.rs<span>tauri - Rust</span></a></h3><div class="compText"><p>API docs.</p></div></div>
      <div class="algo"><h3><a href="https://search.yahoo.com/search?p=more">More</a></h3></div>
    </div>`;

    const outcome = YahooEngine.read(page(html), 10);

    expect(outcome.kind).toBe("results");
    expect(outcome.kind === "results" ? outcome.results.map((result) => result.url) : []).toEqual(["https://docs.rs/tauri"]);
    expect(YahooEngine.read(page(`<p>We did not find results for: zzqx</p>`), 10)).toEqual({ kind: "empty" });
  });

  it("reads DuckDuckGo's wrapped links", () => {
    const html = `<div class="result"><a class="result__a" href="//duckduckgo.com/l/?uddg=${encodeURIComponent("https://example.org/a")}">Example</a><a class="result__snippet">Snippet</a></div>`;

    expect(DuckDuckGoEngine.read(page(html), 10)).toEqual({ kind: "results", results: [{ title: "Example", url: "https://example.org/a", snippet: "Snippet" }] });
  });
});
