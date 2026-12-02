/** 0..1 of the canvas from its left and top edges, with the head's turn there. */
export interface CompanionSpot
{
  readonly x: number;
  readonly y: number;
  /** Radians. */
  readonly yaw: number;
  readonly pitch: number;
  readonly roll: number;
}
