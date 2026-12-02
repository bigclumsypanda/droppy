import { ProviderDestinationValidator } from "./ProviderDestinationValidator";

/**
 * Any HTTPS host, plain HTTP only on this computer (the native transport reaches no other HTTP host), no credentials in
 * the address. A query string is allowed, unlike provider traffic: signed download links carry their signature there,
 * and nothing of the user's is sent.
 */
export class PictureLinkPolicy
{
  /** @throws {Error} Saying why the link is refused. */
  static check(url: string): URL
  {
    let parsed: URL;

    try {
      parsed = new URL(url);
    } catch {
      throw new Error(`${url} is not a link`);
    }

    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      throw new Error(`${parsed.protocol} links cannot be downloaded; use https://`);
    }

    if (parsed.username !== "" || parsed.password !== "") {
      throw new Error("links with a user name or password are refused");
    }

    if (parsed.protocol === "http:" && !ProviderDestinationValidator.isLoopbackProviderHost(parsed.hostname)) {
      throw new Error("plain http:// links work only on this computer; use https://");
    }

    parsed.hash = "";

    return parsed;
  }
}
