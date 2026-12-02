/**
 * A window that changed beyond that (another title, most lines new) is shown whole. Lines are compared without their
 * numbers; a line that got another number is told with its new one, so the agent never acts on a number that moved.
 */
export class DesktopLookDiff
{
  private static readonly MAX_NEW = 30;
  private static readonly MAX_RENUMBERED = 12;

  static describe(before: string | null, after: string): string
  {
    if (before === null) {
      return after;
    }

    const [beforeTitle, ...beforeLines] = before.split("\n");
    const [afterTitle, ...afterLines] = after.split("\n");
    const known = new Set(beforeLines.map((line) => DesktopLookDiff.unnumbered(line)));
    const still = new Set(afterLines.map((line) => DesktopLookDiff.unnumbered(line)));
    const added = afterLines.filter((line) => !known.has(DesktopLookDiff.unnumbered(line)));
    const gone = beforeLines.filter((line) => !still.has(DesktopLookDiff.unnumbered(line))).length;
    const numbered = new Set(beforeLines);
    const renumbered = afterLines.filter((line) => known.has(DesktopLookDiff.unnumbered(line)) && !numbered.has(line));

    if (beforeTitle !== afterTitle || added.length > DesktopLookDiff.MAX_NEW || added.length > afterLines.length / 2) {
      return `The window changed:\n${after}`;
    }

    const shown = renumbered.slice(0, DesktopLookDiff.MAX_RENUMBERED);
    const hidden = renumbered.length - shown.length;
    const moved = renumbered.length === 0 ? [] : ["Renumbered (use these numbers now):", ...shown, ...(hidden > 0 ? [`(${hidden} more renumbered; look again)`] : [])];

    if (added.length === 0 && gone === 0) {
      return moved.length === 0 ? "Nothing in the window changed (numbers as before)." : ["Nothing new in the window, but some numbers moved.", ...moved].join("\n");
    }

    return [`Changed in ${afterTitle} (new things got new numbers):`, ...added, ...(gone > 0 ? [`(${gone} lines went away)`] : []), ...moved].join("\n");
  }

  private static unnumbered(line: string): string
  {
    return line.replace(/#\d+ /gu, "");
  }
}
