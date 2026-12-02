import { OBSERVER_CONFIG } from "../../Config/ObserverConfig";

export class ScreenPrint
{
  /** 0..1; 1 when the prints cannot be compared. */
  static changed(before: readonly number[], after: readonly number[]): number
  {
    if (before.length === 0 || before.length !== after.length) {
      return 1;
    }

    const moved = after.filter((value, index) => Math.abs(value - (before[index] ?? value)) > OBSERVER_CONFIG.cellChange).length;

    return moved / after.length;
  }

  static differs(before: readonly number[], after: readonly number[], share: number = OBSERVER_CONFIG.changedShare): boolean
  {
    return ScreenPrint.changed(before, after) >= share;
  }
}
