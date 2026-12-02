import type { MediaPart } from "@/Application/Ports/Interfaces/MediaPart";

export class MediaPartText
{
  /** 0:07, 12:05, 1:02:05. */
  static clock(seconds: number): string
  {
    const whole = Math.max(0, Math.floor(seconds));
    const hours = Math.floor(whole / 3600);
    const minutes = Math.floor((whole % 3600) / 60);
    const rest = String(whole % 60).padStart(2, "0");

    return hours > 0 ? `${hours}:${String(minutes).padStart(2, "0")}:${rest}` : `${minutes}:${rest}`;
  }

  /** One decimal at most. */
  static seconds(value: number): string
  {
    return String(Math.round(value * 10) / 10);
  }

  static of(shown: string, part: MediaPart, tookMs: number, heard: boolean): string
  {
    return [
      MediaPartText.what(shown, part),
      MediaPartText.where(part),
      ...MediaPartText.said(part, heard),
      ...MediaPartText.pictures(part),
      ...part.notes.map((note) => `Note: ${note}.`),
      MediaPartText.took(part, tookMs),
    ].join("\n");
  }

  private static what(shown: string, part: MediaPart): string
  {
    const { pictures, duration } = part.file;
    const length = duration === null ? "length unknown" : MediaPartText.clock(duration);
    const rate = pictures?.frameRate == null ? "" : `, ${Math.round(pictures.frameRate * 10) / 10} fps`;
    const kind = pictures === null ? "audio" : `video ${pictures.width}×${pictures.height}`;

    return `${shown}: ${kind}, ${length}${rate}${MediaPartText.sound(part)}.`;
  }

  private static sound(part: MediaPart): string
  {
    const { pictures, sound } = part.file;

    if (sound === null) {
      return pictures === null ? "" : ", no sound";
    }

    return `, sound ${Math.round(sound.rate / 100) / 10} kHz ${sound.channels === 1 ? "mono" : `${sound.channels} channels`}`;
  }

  private static where(part: MediaPart): string
  {
    const span = `${MediaPartText.clock(part.from)}–${MediaPartText.clock(part.to)}`;
    const duration = part.file.duration;

    if (duration === null || (part.from <= 0 && part.to >= duration - 0.05)) {
      return `Read ${span} (the whole file).`;
    }

    if (part.to >= duration - 0.05) {
      return `Read ${span}, the end of ${MediaPartText.clock(duration)}.`;
    }

    return `Read ${span} of ${MediaPartText.clock(duration)}; the next part: from ${MediaPartText.seconds(part.to)}.`;
  }

  private static said(part: MediaPart, heard: boolean): string[]
  {
    if (part.lines === null) {
      return heard || part.file.sound === null ? [] : ["What is said was not asked for (hear: false)."];
    }

    if (part.lines.length === 0) {
      return ["Said: nothing (no speech in this part)."];
    }

    return [
      `Said (${part.lines.length} ${part.lines.length === 1 ? "phrase" : "phrases"}, each with when it began; recognized speech, a word may be misheard):`,
      ...part.lines.map((line) => `[${MediaPartText.clock(line.start)}] ${line.text}`),
    ];
  }

  private static pictures(part: MediaPart): string[]
  {
    const sheet = part.sheet;

    if (sheet === null) {
      return [];
    }

    const times = sheet.times.map((time, index) => `${index + 1} at ${MediaPartText.clock(time)}`).join(", ");
    const left = sheet.skipped > 0 ? `; ${sheet.skipped} more looked the same as the one before and were left out` : "";
    const words = part.texts.map((text) => `${text.frame}: ${text.lines.join(" | ")}`);

    return [
      `Pictures (the sheet, ${sheet.columns} across, ${sheet.width}×${sheet.height}, numbered in reading order): ${times}${left}.`,
      ...(words.length > 0 ? ["Words on the pictures (a picture showing the same words as the one before is not repeated):", ...words] : []),
    ];
  }

  private static took(part: MediaPart, tookMs: number): string
  {
    const { loadMs, decodeMs, hearMs, picturesMs, textMs } = part.timings;

    const steps = [
      loadMs >= 500 ? `recognizer loaded ${MediaPartText.secondsOf(loadMs)}` : "",
      decodeMs > 0 ? `sound decoded ${MediaPartText.secondsOf(decodeMs)}` : "",
      hearMs > 0 ? `heard ${MediaPartText.secondsOf(hearMs)}, ${Math.round((part.to - part.from) / (hearMs / 1000))}× faster than it plays` : "",
      picturesMs > 0 ? `pictures ${MediaPartText.secondsOf(picturesMs)}` : "",
      textMs > 0 ? `words ${MediaPartText.secondsOf(textMs)}` : "",
    ].filter((step) => step.length > 0);

    return `Reading this part took ${MediaPartText.secondsOf(tookMs)}${steps.length > 0 ? ` (${steps.join(", ")})` : ""}.`;
  }

  private static secondsOf(ms: number): string
  {
    return `${(ms / 1000).toFixed(1)} s`;
  }
}
