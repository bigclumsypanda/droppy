export interface OnboardingPreference
{
  /** 0 when never shown. */
  readonly welcomeTour: number;
  /** Written by 0.2.x; still read so stored values validate. */
  readonly firstRunSetup?: boolean;
  /** Absent or 0 while it is still to come. */
  readonly setup?: number;
}
