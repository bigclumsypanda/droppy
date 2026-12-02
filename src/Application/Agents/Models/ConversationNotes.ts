import { WHITEBOARD_OUT_OF_SIGHT, WHITEBOARD_UNSEEN } from "../Config/AgentInstructions";
import type { ShownBlock } from "../Interfaces/ShownBlock";

/**
 * Lines for the turn context of the newest user message, so nothing already sent changes and the provider's cached
 * prefix holds.
 */
export class ConversationNotes
{
  private whiteboard: readonly string[] = [];
  private blocks: ReadonlyMap<number, ShownBlock> = new Map();
  private interrupted: string | null = null;
  /** Null: not interrupted. */
  private work: readonly string[] | null = null;
  private desktopKept = false;
  /** Null: they did not. */
  private tookOverAt: Date | null = null;
  /** Null: they did not. */
  private stoppedAt: Date | null = null;
  private readonly whiteboardSeen: () => Promise<boolean>;
  private readonly floatingOver: () => Promise<boolean>;

  /**
   * `whiteboardSeen`: the main window is neither hidden nor minimized. `floatingOver`: Droppy floats over the user's other
   * windows, the main window not in front.
   */
  constructor(whiteboardSeen: () => Promise<boolean> = () => Promise.resolve(true), floatingOver: () => Promise<boolean> = () => Promise.resolve(false))
  {
    this.whiteboardSeen = whiteboardSeen;
    this.floatingOver = floatingOver;
  }

  /** One line per thing (empty: nothing is shown), and the blocks by number. */
  setWhiteboard(lines: readonly string[], blocks: ReadonlyMap<number, ShownBlock> = new Map()): void
  {
    this.whiteboard = lines;
    this.blocks = blocks;
  }

  block(number: number): ShownBlock | null
  {
    return this.blocks.get(number) ?? null;
  }

  /** 0: none. */
  lastBlock(): number
  {
    return Math.max(0, ...this.blocks.keys());
  }

  /** `heard`: what was spoken up to then ("" when nothing was). */
  interruptedAfter(heard: string): void
  {
    this.interrupted = heard.replace(/\s+/gu, " ").trim();
  }

  /** `moved`: the commands that went on in the background. */
  workInterrupted(moved: readonly string[]): void
  {
    this.work = moved;
  }

  /**
   * The user cut in by voice: a desktop the agent was working on stays its own into its next turn (the app does not come
   * back over it). Esc or Stop does not keep it.
   */
  keepDesktop(): void
  {
    this.desktopKept = true;
  }

  stoppedByUser(at: Date = new Date()): void
  {
    this.stoppedAt = at;
  }

  tookOver(at: Date = new Date()): void
  {
    this.tookOverAt = at;
  }

  /** Asked once. */
  takeDesktopKept(): boolean
  {
    const kept = this.desktopKept;
    this.desktopKept = false;

    return kept;
  }

  /** Told every turn the whiteboard is out of sight. A window that cannot be asked counts as seen. */
  async outOfSight(): Promise<readonly string[]>
  {
    const seen = await this.whiteboardSeen().catch(() => true);

    return seen ? [] : [WHITEBOARD_OUT_OF_SIGHT];
  }

  /** For a show_* result, asked at the call; null while the user may be looking at the whiteboard. */
  async unseenWhiteboard(): Promise<string | null>
  {
    return await this.floatingOver().catch(() => false) ? WHITEBOARD_UNSEEN : null;
  }

  reset(): void
  {
    this.whiteboard = [];
    this.blocks = new Map();
    this.interrupted = null;
    this.work = null;
    this.desktopKept = false;
    this.tookOverAt = null;
    this.stoppedAt = null;
  }

  /** An interruption is told once. */
  take(): readonly string[]
  {
    const lines = [...this.whiteboard];

    if (this.interrupted !== null) {
      const heard = this.interrupted.length > 0 ? `they heard only: "${this.interrupted}"` : "they heard none of it";

      lines.push(`The user interrupted your last answer while you were speaking; ${heard}. Do not repeat what they heard; answer what they say now.`);
      this.interrupted = null;
    }

    if (this.work !== null) {
      const moved = this.work.length === 0 ? "" : ` ${this.work.join(", ")} went on in the background (job_output reads it, job_stop ends it).`;

      lines.push(
        `This message interrupted your last turn while you were still working; the user did not stop it. Calls left unfinished did not finish.${moved} Go by what they say now: go on with that work if it still fits, or leave it.`,
      );

      this.work = null;
    }

    if (this.stoppedAt !== null && this.tookOverAt === null) {
      lines.push(
        `The user stopped your last turn at ${this.stoppedAt.toLocaleTimeString()} (Stop or Esc): calls left unfinished did not finish, a foreground command was ended, observer mode is off. Do not take that work up again unless they ask; answer what they say now.`,
      );
    }

    this.stoppedAt = null;

    if (this.tookOverAt !== null) {
      lines.push(
        `The user took the mouse and keys over at ${this.tookOverAt.toLocaleTimeString()} in the program you worked in, which stopped you; they had a reason. Do not take the work up again unless they ask.`,
      );

      this.tookOverAt = null;
    }

    return lines;
  }
}
