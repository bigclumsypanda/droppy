/** Where on its screen Droppy was taken from and let go, in thirds ("top left", "middle", "bottom"). */
export interface DroppyDrag
{
  readonly from: string;
  readonly to: string;
  /** Swung back and forth hard on the way. */
  readonly shaken: boolean;
}
