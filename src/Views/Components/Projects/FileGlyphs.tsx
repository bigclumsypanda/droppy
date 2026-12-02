import { Archive, Braces, Clapperboard, FileText, Image, type LucideIcon, Music, Sheet, Terminal } from "lucide-react";

import { cn } from "@/Views/Lib/Cn/cn";

const KINDS: readonly { readonly extensions: readonly string[]; readonly hue: number; readonly icon: LucideIcon }[] = [
  { extensions: ["png", "jpg", "jpeg", "gif", "webp", "svg", "bmp", "avif", "ico", "heic"], hue: 300, icon: Image },
  { extensions: ["mp3", "wav", "ogg", "oga", "opus", "m4a", "aac", "flac"], hue: 25, icon: Music },
  { extensions: ["mp4", "m4v", "webm", "mov", "ogv", "mkv", "avi"], hue: 350, icon: Clapperboard },
  { extensions: ["ts", "tsx", "js", "jsx", "mjs", "py", "rs", "go", "java", "c", "h", "cpp", "cs", "rb", "php", "html", "css", "sql", "json", "toml", "yaml", "yml", "xml"], hue: 220, icon: Braces },
  { extensions: ["sh", "ps1", "bat", "cmd", "exe", "msi", "dll"], hue: 150, icon: Terminal },
  { extensions: ["csv", "tsv", "xlsx", "xls", "ods"], hue: 145, icon: Sheet },
  { extensions: ["zip", "7z", "rar", "tar", "gz", "bz2", "xz"], hue: 70, icon: Archive },
];

export function FolderGlyph({ className }: { readonly className?: string })
{
  return (
    <svg viewBox="0 0 64 52" aria-hidden="true" className={cn("h-14 w-16 drop-shadow-sm", className)}>
      <path d="M6 10a6 6 0 0 1 6-6h12.5a5 5 0 0 1 3.6 1.5L32 9.5h20a6 6 0 0 1 6 6V40a6 6 0 0 1-6 6H12a6 6 0 0 1-6-6z" style={{ fill: "oklch(0.7 0.12 62)" }} />
      <rect x="4" y="16" width="56" height="32" rx="7" style={{ fill: "oklch(0.83 0.12 78)" }} />
      <rect x="4" y="16" width="56" height="5" rx="2.5" style={{ fill: "white", opacity: 0.28 }} />
    </svg>
  );
}

export function FileGlyph({ extension, className }: { readonly extension: string | null; readonly className?: string })
{
  const lower = extension?.toLowerCase() ?? "";
  const kind = KINDS.find((candidate) => candidate.extensions.includes(lower));
  const Icon = kind?.icon ?? FileText;
  const hue = kind?.hue ?? 250;

  return (
    <span className={cn("relative grid h-16 w-13 place-items-center drop-shadow-sm", className)} aria-hidden="true">
      <svg viewBox="0 0 52 64" className="absolute inset-0 size-full">
        <path
          d="M8 2h24l18 18v36a6 6 0 0 1-6 6H8a6 6 0 0 1-6-6V8a6 6 0 0 1 6-6z"
          style={{ fill: "color-mix(in oklab, var(--foreground) 8%, var(--card))", stroke: "color-mix(in oklab, var(--foreground) 14%, transparent)" }}
          strokeWidth="1.2"
        />
        <path d="M32 2v12a6 6 0 0 0 6 6h12" style={{ fill: "color-mix(in oklab, var(--foreground) 16%, var(--card))" }} />
      </svg>
      <Icon className="relative -mt-1 size-5" style={{ color: `oklch(0.72 0.13 ${hue})` }} />
      {extension !== null && (
        <span
          className="absolute bottom-1.5 left-1/2 max-w-[90%] -translate-x-1/2 truncate rounded-[4px] px-1 text-[8px] leading-3 font-semibold tracking-wide text-white"
          style={{ background: `oklch(0.6 0.13 ${hue})` }}
        >
          {extension.slice(0, 4).toUpperCase()}
        </span>
      )}
    </span>
  );
}
