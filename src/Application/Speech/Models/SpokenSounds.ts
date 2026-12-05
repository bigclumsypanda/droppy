import { SAY_SOUNDS } from "@/Application/Agents/Config/PresentationToolConfig";

/** Sounds in a say's words (`[laughter]`): heard, never shown; a tag the voice does not know is neither. */
export class SpokenSounds
{
  private static readonly TAG = /\s*\[([a-z]+(?:-[a-z]+)*)\]/gu;
  private static readonly KNOWN: ReadonlySet<string> = new Set(SAY_SOUNDS);

  static heard(text: string): string
  {
    return text.replace(SpokenSounds.TAG, (tag, name: string) => (SpokenSounds.KNOWN.has(name) ? tag : "")).trim();
  }

  static hidden(text: string): string
  {
    return text.replace(SpokenSounds.TAG, "").trim();
  }
}
