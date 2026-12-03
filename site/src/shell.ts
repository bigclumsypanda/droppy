import "./styles/base.css";

export type System = "windows" | "mac" | "other";

export function detectSystem(): System
{
  const platform = (navigator as Navigator & { userAgentData?: { platform?: string } }).userAgentData?.platform ?? navigator.platform ?? "";
  const agent = navigator.userAgent;

  if (/win/i.test(platform) || /Windows/.test(agent)) {
    return "windows";
  }

  if (/mac/i.test(platform) || /Macintosh/.test(agent)) {
    return "mac";
  }

  return "other";
}

const REPO = "bigclumsypanda/droppy";
export const RELEASES_URL = `https://github.com/${REPO}/releases/latest`;

export interface Release
{
  readonly version: string;
  readonly tag: string;
  readonly url: string;
  readonly published: string;
  readonly windows: { url: string; size: number; name: string } | null;
  readonly mac: { url: string; size: number; name: string } | null;
  readonly sums: string | null;
}

let releasePromise: Promise<Release | null> | null = null;

/**
 * The release installed copies update to (`releases/latest`: no drafts or prereleases), from GitHub's API (60 asks an
 * hour per visitor without a key); null when it cannot be read, and the links stay on the releases page.
 */
export function latestRelease(): Promise<Release | null>
{
  releasePromise ??= (async () => {
    try {
      const cached = sessionStorage.getItem("droppy-site-release");

      if (cached !== null) {
        return JSON.parse(cached) as Release;
      }
    } catch {
      // Nothing cached.
    }

    try {
      const response = await fetch(`https://api.github.com/repos/${REPO}/releases/latest`, { headers: { Accept: "application/vnd.github+json" } });

      if (!response.ok) {
        return null;
      }

      const newest = (await response.json()) as { tag_name: string; html_url: string; published_at: string; assets: { name: string; size: number; browser_download_url: string }[] };

      const asset = (pattern: RegExp): { url: string; size: number; name: string } | null => {
        const found = newest.assets.find((item) => pattern.test(item.name));

        return found === undefined ? null : { url: found.browser_download_url, size: found.size, name: found.name };
      };

      const release: Release = {
        version: newest.tag_name.replace(/^v/, ""),
        tag: newest.tag_name,
        url: newest.html_url,
        published: newest.published_at,
        windows: asset(/_x64-setup\.exe$/),
        mac: asset(/_aarch64\.dmg$/),
        sums: asset(/^SHA256SUMS$/)?.url ?? null,
      };

      try {
        sessionStorage.setItem("droppy-site-release", JSON.stringify(release));
      } catch {
        // Fine.
      }

      return release;
    } catch {
      return null;
    }
  })();

  return releasePromise;
}

/** Binary megabytes, as GitHub's release page shows them. */
export function megabytes(bytes: number): string
{
  return `${(bytes / 1_048_576).toFixed(1)} MB`;
}

/**
 * Every `[data-download]` link names a system (`auto` follows the visitor's). The page ships pointing at the release
 * page; once the API answers, each points at its installer.
 */
async function wireDownloads(): Promise<void>
{
  const links = [...document.querySelectorAll<HTMLAnchorElement>("a[data-download]")];
  const system = detectSystem();

  links.forEach((link) => {
    const wanted = link.dataset["download"] === "auto" ? system : link.dataset["download"];
    const label = link.querySelector("[data-download-label]");

    if (label !== null && link.dataset["download"] === "auto") {
      label.textContent = wanted === "windows" ? "Download for Windows" : wanted === "mac" ? "Download for Mac" : "Download Droppy";
    }
  });

  document.querySelectorAll<HTMLElement>("[data-system-note]").forEach((note) => {
    note.hidden = system !== "other";
  });

  if (links.length === 0) {
    return;
  }

  const release = await latestRelease();

  if (release === null) {
    return;
  }

  links.forEach((link) => {
    const wanted = link.dataset["download"] === "auto" ? system : link.dataset["download"];
    const asset = wanted === "windows" ? release.windows : wanted === "mac" ? release.mac : null;
    const meta = link.querySelector("[data-download-meta]");

    if (asset !== null) {
      link.href = asset.url;

      if (meta !== null) {
        meta.textContent = `${megabytes(asset.size)}`;
      }
    }
  });

  document.querySelectorAll<HTMLElement>("[data-release-version]").forEach((element) => {
    element.textContent = release.version;
  });
}

function markCurrent(): void
{
  const here = location.pathname.replace(/index\.html$/, "");

  document.querySelectorAll<HTMLAnchorElement>(".nav a.link").forEach((link) => {
    if (new URL(link.href).pathname === here) {
      link.setAttribute("aria-current", "page");
    }
  });
}

export function prefersReducedMotion(): boolean
{
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

markCurrent();
void wireDownloads();
