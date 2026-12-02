import { Readability } from "@mozilla/readability";
import TurndownService from "turndown";

import { DocumentTextExtractor } from "@/Application/Chat/Documents/DocumentTextExtractor";
import type { WorkspacePort } from "@/Application/Ports/Interfaces/WorkspacePort";
import type { WebAccess } from "@/Application/Workspace/Interfaces/WebAccess";
import type { WebPage } from "@/Application/Workspace/Interfaces/WebPage";
import type { WebSearchAnswer } from "@/Application/Workspace/Interfaces/WebSearchAnswer";

import { WEB_READER_CONFIG } from "../Config/WebReaderConfig";
import { BingEngine } from "./Engines/BingEngine";
import { DuckDuckGoEngine } from "./Engines/DuckDuckGoEngine";
import { WikipediaEngine } from "./Engines/WikipediaEngine";
import { YahooEngine } from "./Engines/YahooEngine";
import { WebBody } from "./WebBody";
import { WebSearch } from "./WebSearch";

/**
 * Over the native HTTP transport (no CORS). Pages become Markdown via Readability and Turndown; a page is read once
 * for all its parts, the next `offset` coming from the same reading.
 */
export class WebReader implements WebAccess
{
  private readonly port: Pick<WorkspacePort, "webFetch">;
  private readonly searcher: WebSearch;
  private readonly pages = new Map<string, { readonly at: number; readonly page: WebPage }>();

  constructor(port: Pick<WorkspacePort, "webFetch">)
  {
    this.port = port;
    this.searcher = new WebSearch([new YahooEngine(port), new BingEngine(port), new DuckDuckGoEngine(port), new WikipediaEngine(port)]);
  }

  search(query: string, count: number, signal?: AbortSignal): Promise<WebSearchAnswer>
  {
    return this.searcher.search(query, count, signal);
  }

  async read(url: string, signal?: AbortSignal): Promise<WebPage>
  {
    const kept = this.pages.get(url);

    if (kept !== undefined && Date.now() - kept.at < WEB_READER_CONFIG.keepPageMs) {
      return kept.page;
    }

    const page = await this.fetchPage(url, signal);
    this.pages.set(url, { at: Date.now(), page });

    while (this.pages.size > WEB_READER_CONFIG.keptPages) {
      this.pages.delete(this.pages.keys().next().value!);
    }

    return page;
  }

  async download(url: string, signal?: AbortSignal): Promise<{ readonly bytes: Uint8Array; readonly contentType: string }>
  {
    const response = await this.get(url, "*/*", signal);
    const { bytes, cut } = await WebBody.read(response, WEB_READER_CONFIG.maxDownloadBytes);

    if (cut) {
      throw new Error(`the file is bigger than ${WEB_READER_CONFIG.maxDownloadBytes} bytes; nothing was saved`);
    }

    return { bytes, contentType: response.headers.get("content-type") ?? "" };
  }

  private async fetchPage(url: string, signal?: AbortSignal): Promise<WebPage>
  {
    const response = await this.get(url, "text/html,application/xhtml+xml,text/plain,application/json;q=0.9,application/pdf;q=0.8,*/*;q=0.5", signal);
    const contentType = response.headers.get("content-type") ?? "";
    const finalUrl = response.url || url;
    const { bytes, cut } = await WebBody.read(response, WEB_READER_CONFIG.maxPageBytes);
    const notes: string[] = cut ? [`only the first ${WEB_READER_CONFIG.maxPageBytes} bytes of the page were read`] : [];

    if (/application\/pdf/iu.test(contentType) || new TextDecoder().decode(bytes.subarray(0, 5)) === "%PDF-") {
      const text = cut ? "" : await DocumentTextExtractor.extract(bytes, "application/pdf", WEB_READER_CONFIG.pdf).catch(() => "");

      return { title: "", markdown: text, contentType, url: finalUrl, note: text.trim() === "" ? "a PDF with no text that could be read (a scan, or too big); download_file saves it" : null };
    }

    if (/^(?:image|audio|video|application\/(?:zip|octet-stream|x-))/iu.test(contentType)) {
      throw new Error(`${url} is ${contentType}, not a page; use download_file`);
    }

    const text = WebBody.text(bytes, contentType);

    if (!/html|xml/iu.test(contentType) && !/^\s*<(?:!doctype|html)/iu.test(text)) {
      return { title: "", markdown: text, contentType, url: finalUrl, note: notes[0] ?? null };
    }

    const page = new DOMParser().parseFromString(text, "text/html");
    const base = page.createElement("base");
    base.href = finalUrl;
    page.head.prepend(base);
    const title = page.title.trim();
    const scripts = page.querySelectorAll("script").length;
    const article = new Readability(page.cloneNode(true) as Document).parse();
    const html = article?.content ?? page.body.innerHTML;
    const turndown = new TurndownService({ headingStyle: "atx", codeBlockStyle: "fenced", bulletListMarker: "-" });
    turndown.remove(["script", "style", "noscript", "iframe"]);
    const markdown = turndown.turndown(html).replace(/\n{3,}/gu, "\n\n").trim();

    if (markdown.length < WEB_READER_CONFIG.scriptPageChars && scripts > 3) {
      notes.push("this page is built by scripts in a browser, so little of it could be read here; try another source, or open it on the user's screen with the desktop tools");
    }

    return { title: article?.title ?? title, markdown, contentType, url: finalUrl, note: notes.length > 0 ? notes.join("; ") : null };
  }

  private async get(url: string, accept: string, signal?: AbortSignal): Promise<Response>
  {
    if (!/^https?:\/\//iu.test(url)) {
      throw new Error("only http and https links can be fetched");
    }

    const response = await this.port.webFetch(url, {
      headers: { "User-Agent": WEB_READER_CONFIG.userAgent, Accept: accept, "Accept-Language": WEB_READER_CONFIG.acceptLanguage },
      ...(signal === undefined ? {} : { signal }),
    });

    if (!response.ok) {
      throw new Error(`${url} answered HTTP ${response.status}${response.status === 403 || response.status === 429 ? " (it refuses automated readers; try another source)" : ""}`);
    }

    return response;
  }
}
