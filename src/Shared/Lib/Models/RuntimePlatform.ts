/** A Mac's keyboard wears ⌃ ⌥ ⇧ ⌘ and takes Command where others take Ctrl, and its CPU is slower at Whisper. */
export class RuntimePlatform
{
  static isMac(): boolean
  {
    return typeof navigator !== "undefined" && /Macintosh|Mac OS X/u.test(navigator.userAgent);
  }
}
