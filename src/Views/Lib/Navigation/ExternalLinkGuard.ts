import type { OAuthLoopbackPort } from "@/Application/Ports/Interfaces/OAuthLoopbackPort";

/**
 * The window never navigates away from its own pages nor opens a second one, so a click on an `http(s)` link to
 * another origin goes to the system browser.
 */
export class ExternalLinkGuard
{
  private static browser: Pick<OAuthLoopbackPort, "openExternalUrl"> | null = null;

  /** Idempotent: a repeated call (hot reload, remount) only replaces the browser. */
  static install(browser: Pick<OAuthLoopbackPort, "openExternalUrl">): void
  {
    if (typeof document === "undefined") {
      return;
    }

    const installed = ExternalLinkGuard.browser !== null;
    ExternalLinkGuard.browser = browser;

    if (installed) {
      return;
    }

    document.addEventListener("click", ExternalLinkGuard.handle, { capture: true });
    document.addEventListener("auxclick", ExternalLinkGuard.handle, { capture: true });
  }

  private static readonly handle = (event: MouseEvent): void => {
    if (event.defaultPrevented || (event.type === "auxclick" && event.button !== 1)) {
      return;
    }

    const url = ExternalLinkGuard.externalUrl(event.target);

    if (url === null) {
      return;
    }

    event.preventDefault();
    void ExternalLinkGuard.browser?.openExternalUrl(url).catch(() => undefined);
  };

  private static externalUrl(target: EventTarget | null): string | null
  {
    const anchor = target instanceof Element ? target.closest("a[href]") : null;

    if (!(anchor instanceof HTMLAnchorElement)) {
      return null;
    }

    let url: URL;

    try {
      url = new URL(anchor.href, window.location.href);
    } catch {
      return null;
    }

    const web = url.protocol === "https:" || url.protocol === "http:";

    return web && url.origin !== window.location.origin ? url.href : null;
  }
}
