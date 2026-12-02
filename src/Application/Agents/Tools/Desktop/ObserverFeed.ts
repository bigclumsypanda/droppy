import type { DesktopGlance } from "@/Application/Ports/Interfaces/DesktopGlance";
import type { DesktopPort } from "@/Application/Ports/Interfaces/DesktopPort";

import { OBSERVER_CONFIG } from "../../Config/ObserverConfig";
import type { ObserverNews } from "../../Interfaces/ObserverNews";
import type { Observer } from "../../Models/Observer";
import { ObserverAnswers } from "./ObserverAnswers";
import { ScreenPrint } from "./ScreenPrint";

/**
 * While the agent works, what is due comes with each call's result (`due`): at most one picture, never over one the
 * call brought. While it waits (`watch_screen`), the next thing comes as soon as it is there (`next`), looks paced from
 * the last word so no glance is taken over a conversation. One per turn.
 */
export class ObserverFeed
{
  private readonly port: Pick<DesktopPort, "desktopGlance" | "desktopFrames"> & Partial<Pick<DesktopPort, "desktopRecordTake">>;
  private readonly observer: Observer;
  private lookedAt: number;
  private checking = false;

  constructor(port: Pick<DesktopPort, "desktopGlance" | "desktopFrames"> & Partial<Pick<DesktopPort, "desktopRecordTake">>, observer: Observer)
  {
    this.port = port;
    this.observer = observer;
    this.lookedAt = observer.seen?.at ?? 0;
  }

  /** Null when nothing is (or another call is already looking). */
  async due(pictured: boolean): Promise<ObserverNews | null>
  {
    if (this.checking) {
      return null;
    }

    this.checking = true;

    try {
      const parts: string[] = [];
      const heard = await this.observer.soundDue();

      if (heard !== null) {
        parts.push("ended" in heard ? ObserverAnswers.hearingEnded(heard.ended) : ObserverAnswers.heard(heard));
      }

      let image: ObserverNews["image"];

      // A call that brought its own picture of the screen is the look; none is taken over it.
      if (pictured) {
        this.lookedAt = Date.now();
      } else if (Date.now() - this.lookedAt >= this.observer.interval()) {
        const shown = await this.look();

        if (shown !== null) {
          parts.push(shown.summary);
          image = shown.image;
        }
      }

      return parts.length === 0 ? null : { summary: `[Observer mode, while you worked] ${parts.join(" ")} ${ObserverAnswers.WORKING}`, ...(image === undefined ? {} : { image }) };
    } finally {
      this.checking = false;
    }
  }

  /** Nothing is looked at while anyone talks; a line once `waitMs` passed with nothing. */
  async next(signal: AbortSignal | undefined, waitMs: number): Promise<ObserverNews>
  {
    const since = Date.now();

    for (;;) {
      await ObserverFeed.either(this.observer.waitForQuiet(), signal);

      const heard = await this.observer.soundDue();

      if (heard !== null) {
        return { summary: `${"ended" in heard ? ObserverAnswers.hearingEnded(heard.ended) : ObserverAnswers.heard(heard)} ${ObserverAnswers.REMARK}` };
      }

      const waited = Date.now() - since;

      if (waited >= waitMs) {
        return { summary: ObserverAnswers.nothing(Math.round(waited / 1000)) };
      }

      const left = this.observer.interval() - Math.min(this.observer.quietFor(), Date.now() - this.lookedAt);

      if (left > 0) {
        const pause = Math.min(left, waitMs - waited);

        await ObserverAnswers.pause(this.observer.hearsSound ? Math.min(pause, OBSERVER_CONFIG.soundCheckMs) : pause, signal);

        continue;
      }

      const shown = await this.look();

      if (shown !== null) {
        return { summary: `${shown.summary} ${ObserverAnswers.REMARK}`, ...(shown.image === undefined ? {} : { image: shown.image }) };
      }
    }
  }

  /** Null when it did not change since the agent last saw it. */
  private async look(): Promise<ObserverNews | null>
  {
    this.lookedAt = Date.now();

    if (this.observer.recording && this.port.desktopRecordTake !== undefined) {
      return this.recorded(this.port.desktopRecordTake);
    }

    const tuning = this.observer.tuning();
    const glance = await this.port.desktopGlance({ maxSide: tuning.pictureSide });
    const seen = this.observer.seen;

    if (seen !== null && seen.front === glance.front && !ScreenPrint.differs(seen.print, glance.print, tuning.changedShare)) {
      return null;
    }

    return this.show(glance, seen?.at ?? null);
  }

  private async show(glance: DesktopGlance, lastAt: number | null): Promise<ObserverNews>
  {
    const now = Date.now();
    const later = lastAt === null ? "The screen now" : `The screen ${Math.round((now - lastAt) / 1000)} s after your last look`;
    const front = glance.front === null ? "" : ` · in front: "${glance.front}"`;
    const frames = this.observer.frames;
    const tuning = this.observer.tuning();

    this.observer.seen = { print: glance.print, front: glance.front, at: now };

    if (frames.kind === "storyboard") {
      const perSecond = frames.perSecond ?? tuning.framesPerSecond;
      const sheet = await this.port.desktopFrames({ screen: true, count: frames.count ?? tuning.frames, everyMs: Math.round(1000 / perSecond), maxSide: tuning.storyboardSide });
      const skipped = sheet.skipped > 0 ? ` (${sheet.skipped} more were the same as the frame before them and left out)` : "";

      return {
        summary: `${later}${front}: a storyboard of ${sheet.times.length} frames, numbered left to right, top to bottom, taken at ${sheet.times.join(", ")} ms${skipped}.`,
        image: { mediaType: "image/jpeg", dataBase64: sheet.data },
      };
    }

    return { summary: `${later}${front}.`, image: { mediaType: "image/jpeg", dataBase64: glance.data } };
  }

  /** Null when the screen did not change. */
  private async recorded(take: NonNullable<DesktopPort["desktopRecordTake"]>): Promise<ObserverNews | null>
  {
    const recorded = await take({ maxSide: this.observer.tuning().storyboardSide });

    if (recorded === null) {
      return null;
    }

    const now = Date.now();
    const lastAt = this.observer.seen?.at ?? null;
    const later = lastAt === null ? "The screen, recorded" : `The screen, recorded over the ${Math.round((now - lastAt) / 1000)} s since your last look`;
    const { sheet } = recorded;
    const left = recorded.dropped > 0 ? ` (${recorded.dropped} earlier changed frames did not fit)` : "";

    this.observer.seen = { print: [], front: null, at: now };

    return {
      summary: `${later}: ${sheet.times.length} frames that changed, numbered left to right, top to bottom, taken at ${sheet.times.join(", ")} ms, the last ${
        (recorded.newestAgo / 1000).toFixed(1)
      } s ago${left}.`,
      image: { mediaType: "image/jpeg", dataBase64: sheet.data },
    };
  }

  /** Rejects at once when `signal` aborts (the call gives way, or the turn stops). */
  private static either(promise: Promise<void>, signal: AbortSignal | undefined): Promise<void>
  {
    if (signal === undefined) {
      return promise;
    }

    return new Promise((resolve, reject) => {
      if (signal.aborted) {
        reject(new Error("aborted"));

        return;
      }

      const stop = (): void => reject(new Error("aborted"));

      signal.addEventListener("abort", stop, { once: true });

      void promise.then(() => {
        signal.removeEventListener("abort", stop);
        resolve();
      });
    });
  }
}
