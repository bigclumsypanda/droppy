import type { DesktopPort } from "@/Application/Ports/Interfaces/DesktopPort";

import type { DesktopWaitAsk } from "../../Interfaces/DesktopWaitAsk";
import type { DesktopWaited } from "../../Interfaces/DesktopWaited";
import type { DesktopWaitSeen as Seen } from "../../Interfaces/DesktopWaitSeen";

/** Looks every few tenths of a second, each a short call, so a stop or an interruption ends the wait at once. */
export class DesktopWait
{
  static readonly DEFAULT_SECONDS = 10;
  private static readonly EVERY_MS = 400;

  static async until(port: DesktopPort, ask: DesktopWaitAsk, inWindow: string | null, signal?: AbortSignal): Promise<DesktopWaited>
  {
    const seconds = ask.seconds !== undefined && ask.seconds > 0 ? ask.seconds : DesktopWait.DEFAULT_SECONDS;
    const started = Date.now();
    const gone = ask.gone === true;
    const text = ask.text?.trim() ?? "";
    const windowWords = ask.window?.trim() ?? "";

    if (text.length === 0 && windowWords.length === 0) {
      throw new Error("give text (words to wait for in a window) or window (a window to wait for)");
    }

    let seen: Seen = { present: false, title: windowWords, window: null };

    for (;;) {
      if (signal?.aborted === true) {
        return { met: false, said: "NOT DONE: the turn was stopped while it waited", window: seen.window };
      }

      seen = text.length > 0 ? await DesktopWait.lookFor(port, text, windowWords.length > 0 ? windowWords : inWindow) : await DesktopWait.windowFor(port, windowWords);

      const waited = ((Date.now() - started) / 1000).toFixed(1);

      if (seen.present !== gone) {
        return { met: true, said: DesktopWait.came(text, windowWords, seen, gone, waited), window: seen.window };
      }

      if (Date.now() - started >= seconds * 1000) {
        return { met: false, said: `NOT YET: ${DesktopWait.notYet(text, windowWords, seen, gone)} after ${seconds} s`, window: seen.window };
      }

      await DesktopWait.pause(signal);
    }
  }

  /** The one in front for null. */
  private static async lookFor(port: DesktopPort, text: string, window: string | null): Promise<Seen>
  {
    try {
      const answer = await port.desktopLook({ ...(window === null ? {} : { window }), find: text });

      return { present: (answer.look.matched ?? 0) > 0, title: answer.look.window.title, window: answer.look.window.handle };
    } catch (error) {
      // The window is not open (yet): nothing in it shows.
      if (error instanceof Error && error.message.includes("no window matches")) {
        return { present: false, title: window ?? "", window: null };
      }

      throw error;
    }
  }

  private static async windowFor(port: DesktopPort, words: string): Promise<Seen>
  {
    const lower = words.toLowerCase();
    const found = (await port.desktopWindows()).find((window) => window.title.toLowerCase().includes(lower) || window.app.toLowerCase().includes(lower));

    return found === undefined ? { present: false, title: words, window: null } : { present: true, title: found.title, window: found.handle };
  }

  private static came(text: string, window: string, seen: Seen, gone: boolean, waited: string): string
  {
    if (text.length > 0) {
      return `"${text}" ${gone ? "went from" : "showed in"} "${seen.title}" after ${waited} s`;
    }

    return gone ? `no window with "${window}" is open any more, after ${waited} s` : `the window "${seen.title}" is open, after ${waited} s`;
  }

  private static notYet(text: string, window: string, seen: Seen, gone: boolean): string
  {
    if (text.length > 0) {
      return gone ? `"${text}" still shows in "${seen.title}"` : `"${text}" has not shown in "${seen.title}"`;
    }

    return gone ? `"${seen.title}" is still open` : `no window with "${window}" opened`;
  }

  private static pause(signal?: AbortSignal): Promise<void>
  {
    return new Promise((resolve) => {
      const timer = setTimeout(done, DesktopWait.EVERY_MS);

      function done(): void
      {
        clearTimeout(timer);
        signal?.removeEventListener("abort", done);
        resolve();
      }

      signal?.addEventListener("abort", done, { once: true });
    });
  }
}
