export interface LauncherFeed
{
  readonly listening: boolean;
  /** The bar's microphone may open. */
  readonly inputOn: boolean;
  readonly heard: string;
  /** 0..1: the user's microphone, or Droppy's voice while it speaks. */
  readonly level: number;
  readonly speaking: boolean;
  /** Root class and color variables, so the bar wears the main window's colors. */
  readonly theme: { readonly className: string; readonly style: string };
  /** The folder's own commands and skills; Droppy's are the bar's own. */
  readonly commands: readonly { readonly name: string; readonly description: string; readonly skill?: boolean }[];
  /** `project` null before one is open; `agent` only in ACP mode. */
  readonly place: { readonly project: string | null; readonly agent: string | null };
  /** Newest first, as plain text: the bar's arrow keys. */
  readonly recalled: readonly string[];
}
