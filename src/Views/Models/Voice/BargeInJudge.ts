import { BARGE_IN } from "./Config/TurnTakingConfig";
import type { BargeInVerdict } from "./Types/BargeInVerdict";

/** Droppy's own words coming back are `echo`; enough words of the user's own `interrupt`; anything less `wait`. */
export class BargeInJudge
{
  static judge(heard: string, spoken: string): BargeInVerdict
  {
    const words = BargeInJudge.words(heard);

    if (words.length === 0) {
      return "wait";
    }

    const said = new Set(BargeInJudge.words(spoken));
    const echoed = words.filter((word) => said.has(word)).length;

    if (echoed / words.length >= BARGE_IN.echoShare) {
      return "echo";
    }

    return words.length >= BARGE_IN.minWords ? "interrupt" : "wait";
  }

  private static words(text: string): readonly string[]
  {
    return text.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter((word) => word.length > 0);
  }
}
