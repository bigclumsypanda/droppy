/** Reserved for window state; defined now so the persisted payload stays stable. */
export interface WindowPreference
{
  readonly width: number;
  readonly height: number;
  readonly maximized: boolean;
}
