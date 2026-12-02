import type { ChatAsk } from "../Chat/Navigation/Interfaces/ChatAsk";
import { LAUNCHER_CONFIG } from "./Config/LauncherConfig";
import type { LauncherSessionParts } from "./Interfaces/LauncherSessionParts";

/**
 * A request typed in the bar goes into the chat on screen; one said aloud goes by itself, and the bar goes once its turn
 * started. Droppy is held on screen until it has answered. The microphone the bar opened closes as soon as the user
 * types or the bar goes with nothing asked; a request said aloud keeps it through the answer, then it closes unless
 * hands-free keeps listening.
 */
export class LauncherSession
{
  private readonly parts: LauncherSessionParts;
  private feeding: ReturnType<typeof setInterval> | null = null;
  private shown = false;
  private asked = false;
  private openedMicrophone = false;
  /** The floor was the user's at some point since the summons: a turn starting after that is what they said. */
  private floorWasUsers = false;
  /** Words were heard while the bar was up: only then is a turn that starts the request said aloud in it. */
  private heardHere = false;
  private stopWaiting: (() => void) | null = null;

  constructor(parts: LauncherSessionParts)
  {
    this.parts = parts;
  }

  async summoned(): Promise<void>
  {
    // Told twice (the event goes to the bar's window and to this one, and every window hears both): once is the summons.
    if (this.shown) {
      return;
    }

    this.shown = true;
    this.asked = false;
    this.openedMicrophone = false;
    this.floorWasUsers = false;
    this.heardHere = false;
    this.stopWaiting?.();
    this.stopWaiting = null;
    void this.parts.overlay.holdDroppy("answer", true).catch(() => undefined);
    this.feed();
    this.feeding = setInterval(() => this.feed(), LAUNCHER_CONFIG.feedEveryMs);

    if (this.parts.listens() && !this.parts.voice.snapshot().listening) {
      this.openedMicrophone = true;
      await this.parts.voice.toggleListening();
    }
  }

  async dismissed(): Promise<void>
  {
    if (!this.shown) {
      return;
    }

    this.shown = false;
    this.stopFeeding();

    if (this.asked) {
      return;
    }

    this.release();

    // Nothing asked: the microphone the bar opened was for the bar alone, unless hands-free keeps it listening.
    if (this.openedMicrophone && !this.parts.handsFree() && this.parts.voice.snapshot().listening) {
      await this.parts.voice.toggleListening();
    }
  }

  submitted(ask: ChatAsk): void
  {
    this.asked = true;
    this.parts.ask(ask);
    this.awaitAnswer();
    this.typing();
  }

  /** They write: a microphone the bar opened closes and stays closed after the answer. */
  typing(): void
  {
    if (!this.openedMicrophone) {
      return;
    }

    this.openedMicrophone = false;

    if (this.parts.voice.snapshot().listening) {
      void this.parts.voice.toggleListening();
    }
  }

  dispose(): void
  {
    this.stopFeeding();
    this.release();
  }

  private feed(): void
  {
    const snapshot = this.parts.voice.snapshot();

    if (snapshot.phase !== "thinking") {
      this.floorWasUsers = true;
    }

    const heard = [...snapshot.heard.finals, snapshot.heard.partial].join(" ").replace(/\s+/gu, " ").trim();

    this.heardHere ||= heard.length > 0;

    // Said aloud, the request went out as the user's message: its turn started, so the bar goes. A turn that starts
    // for anything else (observer mode, a queued message, news) leaves the bar and what is typed in it alone.
    if (this.shown && !this.asked && this.floorWasUsers && this.heardHere && snapshot.phase === "thinking") {
      this.asked = true;
      this.awaitAnswer();
      void this.parts.launcher.dismissLauncher(true).catch(() => undefined);

      return;
    }

    this.parts.launcher.feedLauncher({
      listening: snapshot.listening,
      inputOn: this.parts.inputOn(),
      heard,
      level: this.parts.voice.level(),
      speaking: snapshot.phase === "speaking",
      theme: this.parts.theme(),
      commands: this.parts.commands(),
      place: this.parts.place(),
      recalled: this.parts.recalled(),
    });
  }

  /** Its turn started and it is quiet again (or no turn came at all). */
  private awaitAnswer(): void
  {
    this.stopWaiting?.();

    let answering = false;

    const check = (): void => {
      const phase = this.parts.voice.snapshot().phase;

      if (phase === "thinking" || phase === "speaking") {
        answering = true;

        return;
      }

      if (answering) {
        this.release();
      }
    };

    const unsubscribe = this.parts.voice.subscribe(check);

    const giveUp = setTimeout(() => {
      if (!answering) {
        this.release();
      }
    }, LAUNCHER_CONFIG.answerStartMs);

    this.stopWaiting = () => {
      unsubscribe();
      clearTimeout(giveUp);
    };

    check();
  }

  private release(): void
  {
    if (this.stopWaiting !== null) {
      this.stopWaiting();
      this.stopWaiting = null;
    }

    void this.parts.overlay.holdDroppy("answer", false).catch(() => undefined);
  }

  private stopFeeding(): void
  {
    if (this.feeding !== null) {
      clearInterval(this.feeding);
      this.feeding = null;
    }
  }
}
