import type { SpeechInstallProgress } from "@/Application/Speech/Interfaces/SpeechInstallProgress";

/** The catalogue writes a note in brackets after the name ("Whisper small (lighter, less accurate)"). */
export class SpeechModelLabels
{
  /** In MB. */
  private static readonly GIGABYTE_MB = 1000;

  static name(title: string): string
  {
    return title.split(" (")[0] ?? title;
  }

  static note(title: string): string | null
  {
    const open = title.indexOf(" (");

    if (open < 0 || !title.endsWith(")")) {
      return null;
    }

    const note = title.slice(open + 2, -1).trim();

    return note.length > 0 ? note : null;
  }

  /** Drops the recommendation it opens with ("recommended on a Mac: …"), for a page that shows it as a badge. */
  static unrecommended(note: string): string
  {
    return note.replace(/^recommended[^:]*:\s*/i, "");
  }

  static size(megabytes: number): { readonly unit: "sizeMb" | "sizeGb"; readonly size: string }
  {
    return megabytes >= SpeechModelLabels.GIGABYTE_MB ? { unit: "sizeGb", size: (megabytes / 1024).toFixed(1) } : { unit: "sizeMb", size: String(megabytes) };
  }

  /** A download of unknown size shows a third. */
  static installPercent(step: SpeechInstallProgress): number
  {
    if (step.unpacking) {
      return 100;
    }

    return step.total === null ? 30 : (step.received / step.total) * 100;
  }
}
