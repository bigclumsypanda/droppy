import type { ClipboardImage } from "@/Application/Ports/Interfaces/ClipboardImage";

export interface ClipboardPort
{
  /** Null when there is none. */
  readClipboardImage(): Promise<ClipboardImage | null>;
  /** Null when there is none. */
  readClipboardText(): Promise<string | null>;
}
