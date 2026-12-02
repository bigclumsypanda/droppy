/** Words in a window (`text`), or a window itself (`window` alone); `gone` waits for it to go. */
export interface DesktopWaitAsk
{
  readonly text?: string;
  readonly window?: string;
  readonly gone?: boolean;
  readonly seconds?: number;
}
