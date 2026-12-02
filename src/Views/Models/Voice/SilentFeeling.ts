import type { DroppyAgentEvent } from "@/Application/Agents/Types/DroppyAgentEvent";
import type { SayEmotion } from "@/Application/Agents/Types/SayEmotion";
import { PartialToolText } from "@/Application/Speech/Models/PartialToolText";
import { SayEmotionReader } from "@/Application/Speech/Models/SayEmotionReader";
import { SayScript } from "@/Application/Speech/Models/SayScript";

import { SILENT_FEELING_SECONDS } from "./Config/SilentFeelingConfig";

/** `say` with only `feel`: nothing is spoken, so no caption or name tag line comes of it. */
export class SilentFeeling
{
  private shown: { readonly emotion: SayEmotion; readonly until: number } | null = null;
  private readonly now: () => number;

  constructor(now: () => number = () => performance.now() / 1000)
  {
    this.now = now;
  }

  hear(event: DroppyAgentEvent): void
  {
    if (event.type !== "tool-requested" || event.toolName !== "say") {
      return;
    }

    const args = PartialToolText.args(event.input);
    const emotion = SayEmotionReader.read(args["feel"]);

    if (emotion !== null && SayScript.text(args).length === 0) {
      this.shown = { emotion, until: this.now() + SILENT_FEELING_SECONDS };
    }
  }

  current(): SayEmotion | null
  {
    return this.shown !== null && this.now() <= this.shown.until ? this.shown.emotion : null;
  }
}
