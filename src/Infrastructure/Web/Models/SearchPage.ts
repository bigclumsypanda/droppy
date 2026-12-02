import type { WorkspacePort } from "@/Application/Ports/Interfaces/WorkspacePort";

import { WEB_READER_CONFIG, WEB_SEARCH_CONFIG } from "../Config/WebReaderConfig";
import type { EngineOutcome } from "../Types/EngineOutcome";
import { WebBody } from "./WebBody";

/**
 * A refusal is an error status (with its Retry-After), a bot check or a consent wall. Results found on a page always
 * count, whatever else it says.
 */
export class SearchPage
{
  private static readonly WALL = /captcha|unusual traffic|verify (?:that )?you(?:'re| are)(?: a)? human|are you a robot|challenge-form|cf-chl|g-recaptcha|consent\.|before you continue/iu;

  static async load(port: Pick<WorkspacePort, "webFetch">, url: string, signal: AbortSignal): Promise<Document | Extract<EngineOutcome, { kind: "refused" }>>
  {
    const ask = (): Promise<Response> =>
      port.webFetch(url, {
        headers: { "User-Agent": WEB_READER_CONFIG.userAgent, Accept: "text/html,application/xhtml+xml", "Accept-Language": WEB_READER_CONFIG.acceptLanguage },
        signal,
      });

    // Engines drop a connection now and then: asked once more after a moment.
    const response = await ask().catch(async (error: unknown) => {
      if (signal.aborted) {
        throw error;
      }

      await new Promise((resolve) => setTimeout(resolve, WEB_SEARCH_CONFIG.retryAfterMs));

      return ask();
    });

    if (!response.ok) {
      const retry = Number(response.headers.get("retry-after") ?? "");

      return { kind: "refused", reason: `HTTP ${response.status}`, ...(Number.isFinite(retry) && retry > 0 ? { retryAfterMs: retry * 1000 } : {}) };
    }

    const { bytes } = await WebBody.read(response, WEB_SEARCH_CONFIG.maxPageBytes);

    return new DOMParser().parseFromString(WebBody.text(bytes, response.headers.get("content-type") ?? ""), "text/html");
  }

  /** A wall when it reads like one, otherwise a page this reader no longer understands. */
  static unread(page: Document): Extract<EngineOutcome, { kind: "refused" }>
  {
    const text = `${page.title} ${page.body.textContent.slice(0, 20_000)} ${page.querySelector("form")?.outerHTML.slice(0, 2000) ?? ""}`;

    return { kind: "refused", reason: SearchPage.WALL.test(text) ? "a bot check or consent page" : "a page it could not read" };
  }

  static web(url: string | null): string | null
  {
    if (url === null) {
      return null;
    }

    try {
      const parsed = new URL(url);

      return parsed.protocol === "http:" || parsed.protocol === "https:" ? parsed.toString() : null;
    } catch {
      return null;
    }
  }
}
