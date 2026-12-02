/** A damped spring: how fast it swings (radians per second), how soon it settles (1 would not swing past) and how far it may go. */
export interface CompanionSpringTune
{
  readonly rate: number;
  readonly damping: number;
  readonly most: number;
}
