import type { MediaKind } from "../Types/MediaKind";

export class MediaKinds
{
  private static readonly TYPES: Readonly<Record<string, readonly [MediaKind, string]>> = {
    png: ["image", "image/png"],
    jpg: ["image", "image/jpeg"],
    jpeg: ["image", "image/jpeg"],
    gif: ["image", "image/gif"],
    webp: ["image", "image/webp"],
    svg: ["image", "image/svg+xml"],
    bmp: ["image", "image/bmp"],
    avif: ["image", "image/avif"],
    mp3: ["audio", "audio/mpeg"],
    wav: ["audio", "audio/wav"],
    ogg: ["audio", "audio/ogg"],
    oga: ["audio", "audio/ogg"],
    opus: ["audio", "audio/ogg"],
    m4a: ["audio", "audio/mp4"],
    aac: ["audio", "audio/aac"],
    flac: ["audio", "audio/flac"],
    mp4: ["video", "video/mp4"],
    m4v: ["video", "video/mp4"],
    webm: ["video", "video/webm"],
    mov: ["video", "video/quicktime"],
    ogv: ["video", "video/ogg"],
    pdf: ["pdf", "application/pdf"],
  };

  private static readonly TEXT = new Set([
    "txt",
    "md",
    "markdown",
    "json",
    "csv",
    "tsv",
    "log",
    "xml",
    "yaml",
    "yml",
    "toml",
    "ini",
    "ts",
    "tsx",
    "js",
    "jsx",
    "mjs",
    "py",
    "rs",
    "go",
    "java",
    "c",
    "h",
    "cpp",
    "cs",
    "rb",
    "php",
    "sh",
    "ps1",
    "html",
    "css",
    "sql",
  ]);

  static of(path: string): { readonly kind: MediaKind; readonly mediaType: string }
  {
    const name = path.split(/[?#]/u)[0] ?? path;
    const extension = name.includes(".") ? name.split(".").pop()!.toLowerCase() : "";
    const known = MediaKinds.TYPES[extension];

    if (known !== undefined) {
      return { kind: known[0], mediaType: known[1] };
    }

    return MediaKinds.TEXT.has(extension) ? { kind: "text", mediaType: "text/plain" } : { kind: "other", mediaType: "application/octet-stream" };
  }
}
