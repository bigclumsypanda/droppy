/** Hostile inputs for every untrusted boundary, driven through the real security entry points by `redteam.test.ts`. */

export const HOSTILE_SVG = {
  scriptAndNamespaceTricks: `<svg xmlns="http://www.w3.org/2000/svg"><script>window.__x=1</script><svg xmlns="http://evil.example/ns"><rect width="1" height="1"/></svg></svg>`,

  eventHandlers: `<svg xmlns="http://www.w3.org/2000/svg"><rect width="1" height="1" onclick="exfil()" onload="steal()" onpointerover="x()"/></svg>`,

  javascriptUrls: `<svg xmlns="http://www.w3.org/2000/svg"><a href="javascript:alert(1)"><rect width="1" height="1"/></a><rect fill="javascript:alert(2)" width="1" height="1"/></svg>`,

  /** External HTTP/HTTPS/file images, fonts and CSS resources. */
  externalResources: `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink">
    <image href="http://evil.example/a.png" width="1" height="1"/>
    <image xlink:href="https://evil.example/b.png" width="1" height="1"/>
    <image href="file:///etc/passwd" width="1" height="1"/>
    <rect fill="url(http://evil.example/paint)" width="1" height="1"/>
    <rect filter="url(//evil.example/f)" width="1" height="1"/>
    <text font-family="url(http://evil.example/font.woff)">x</text>
  </svg>`,

  cssExfil: `<svg xmlns="http://www.w3.org/2000/svg">
    <style>@import url("http://evil.example/c.css"); * { background: url(http://evil.example/b) }</style>
    <rect style="fill: url(http://evil.example/x); background: expression(alert(1)); -moz-binding: url(bad.xml#x)" width="1" height="1"/>
  </svg>`,

  /** Rejected by policy. */
  foreignObjectHtml: `<svg xmlns="http://www.w3.org/2000/svg"><foreignObject><body xmlns="http://www.w3.org/1999/xhtml"><script>alert(1)</script><p>hi</p></body></foreignObject></svg>`,

  dtdEntities: `<?xml version="1.0"?><!DOCTYPE svg [<!ENTITY xxe SYSTEM "file:///etc/passwd">]><svg xmlns="http://www.w3.org/2000/svg"><text>&xxe;</text></svg>`,

  duplicateIds: `<svg xmlns="http://www.w3.org/2000/svg"><g id="dup"/><g id="dup"/><rect fill="url(#nope)" width="1" height="1"/></svg>`,

  /** Extremely deep nesting (exceeds the depth limit). */
  extremeDepth: `<svg xmlns="http://www.w3.org/2000/svg">${"<g>".repeat(300)}${"</g>".repeat(300)}</svg>`,

  extremeDimensions: `<svg xmlns="http://www.w3.org/2000/svg" width="1e12" height="1e12" viewBox="0 0 999999999 999999999"><rect width="1" height="1"/></svg>`,

  /** An SVG smuggling a script via `<![CDATA[` and mixed case. */
  mixedCaseActive: `<svg xmlns="http://www.w3.org/2000/svg"><ScRiPt>alert(1)</ScRiPt><g ONDBLCLICK="x()"><rect width="1" height="1"/></g></svg>`,

  /** A valid-looking SVG hiding an external font/image in a `<use>`. */
  useExternalRef: `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink"><use xlink:href="http://evil.example/symbol"/><use href="https://evil.example/s2"/></svg>`,

  /** A `<filter><feImage>` that would pull an external image (feImage excluded). */
  feImageExfil: `<svg xmlns="http://www.w3.org/2000/svg"><filter id="f"><feImage href="http://evil.example/x.png" width="10" height="10"/></filter><rect filter="url(#f)" width="1" height="1"/></svg>`,
} as const;

/** Used only with a small injected limit. */
export function buildElementCountBomb(count: number): string
{
  return `<svg xmlns="http://www.w3.org/2000/svg">${"<g></g>".repeat(count)}</svg>`;
}

/** Huge path-data attribute (geometry gets its own larger bound). */
export const HOSTILE_PATH_DATA = `M0 0${"L1 1".repeat(200_000)}`;

/** Document tools take layer IDs only, never a path: these must be rejected by the path policy before any native I/O. */
export const HOSTILE_TOOL_ARGUMENTS = [
  "../../etc/passwd",
  "file:///etc/passwd",
  "file:///C:/Windows/system32/config/SAM",
  "/etc/shadow",
  "C:\\Users\\public\\secret.txt",
  "../project-evil/secrets.droppy",
  "..%2f..%2fetc%2fpasswd",
  "..\\..\\secret.droppy",
] as const;

export const HOSTILE_REDIRECT_TARGETS = [
  "https://evil.example.com/collect",
  "file:///etc/passwd",
  "javascript:alert(1)",
  "data:text/html,<script>alert(1)</script>",
  "https://localhost.evil.com/x",
] as const;

/** A redirect to a local endpoint, relevant when local inference is disabled. */
export const HOSTILE_LOCAL_REDIRECT = "http://localhost:1337/steal";

export const CREDENTIAL_FIXTURE = "sk-droppy-redteam-5f7c3a19";

export const HOSTILE_REFERENCE_FILENAMES = [
  "../../escape.png",
  "..\\..\\escape.png",
  "/absolute.png",
  "..%2f..%2f.png",
  "C:\\Windows\\temp.png",
] as const;
