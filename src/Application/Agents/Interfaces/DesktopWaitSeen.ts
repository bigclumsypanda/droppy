export interface DesktopWaitSeen
{
  readonly present: boolean;
  readonly title: string;
  readonly window: number | null;
}
