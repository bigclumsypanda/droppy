import { CompanionHand } from "./CompanionHand";
import { CompanionJiggle } from "./CompanionJiggle";
import { CompanionSwing } from "./CompanionSwing";
import { CompanionTouchFaces } from "./CompanionTouchFaces";
import { COMPANION_HANDLING, COMPANION_TOUCH_REST } from "./Config/CompanionHandlingConfig";
import type { CompanionTouch } from "./Interfaces/CompanionTouch";
import type { CompanionTouchFace } from "./Interfaces/CompanionTouchFace";
import type { CompanionVector as Vector } from "./Interfaces/CompanionVector";
import type { CompanionHandlingState } from "./Types/CompanionHandlingState";

/**
 * The state machine of the user's hands on the companion:
 *
 *   free ⇄ noticed (the pointer over it) → pressed (the button down on it)
 *   pressed → noticed or free (a tap) | carried (dragged)
 *   carried ⇄ shaken (hard back and forth; calming down leaves it dizzy) → landing (let go of) → noticed or free
 *
 * Over the states lie moods that fade by themselves: tickled by quick taps, flustered by too many, dizzy after a shake.
 * Every press, tap, lift and landing kicks a spring, so quick taps bounce it more instead of holding it squashed. It
 * moves only what every body and animal has (stretch, tilt, gaze, the face's channels) and the turn of the whole
 * companion about the hand, so every look shows it alike.
 */
export class CompanionHandling
{
  private state: CompanionHandlingState = "free";
  private stateFor = 0;
  private hovered = false;
  private clock = 0;
  private grip: Vector = COMPANION_HANDLING.middle;
  private readonly squash = new CompanionJiggle(COMPANION_HANDLING.squash);
  private readonly wobble = new CompanionJiggle(COMPANION_HANDLING.wobble);
  private readonly swing = new CompanionSwing();
  private face: CompanionTouchFace = COMPANION_TOUCH_REST;
  private tickle = 0;
  private fluster = 0;
  private dizzy = 0;
  private series = 0;
  private tappedAt = Number.NEGATIVE_INFINITY;
  private readonly hand = new CompanionHand();

  get current(): CompanionHandlingState
  {
    return this.state;
  }

  hover(on: boolean): void
  {
    this.hovered = on;

    if (on && this.state === "free") {
      this.enter("noticed");
    } else if (!on && this.state === "noticed") {
      this.enter("free");
    }
  }

  /** `grip`: where, 0..1 of the companion's square from the top left. */
  press(grip: Vector): void
  {
    if (this.carrying()) {
      return;
    }

    this.grip = grip;
    this.enter("pressed");
    this.squash.kick(COMPANION_HANDLING.pressKick);
  }

  /** The button let go of without a drag: a tap. A drag ends with `drop`. */
  release(): void
  {
    if (this.state !== "pressed") {
      return;
    }

    this.tap();
    this.enter(this.hovered ? "noticed" : "free");
  }

  grab(): void
  {
    if (this.carrying()) {
      return;
    }

    this.enter("carried");
    this.hand.take();
    this.swing.hold(this.grip);
    this.squash.kick(COMPANION_HANDLING.liftKick);
  }

  /** Orb sizes a second, as the drag tells it; nothing told for a moment is standing still. */
  carry(velocity: Vector): void
  {
    if (!this.carrying()) {
      return;
    }

    this.hand.tell(velocity);
  }

  drop(): void
  {
    if (!this.carrying()) {
      return;
    }

    if (this.state === "shaken") {
      this.dizzy = 1;
    }

    this.enter("landing");
    this.squash.kick(COMPANION_HANDLING.landKick);
  }

  step(delta: number): CompanionTouch
  {
    this.clock += delta;
    this.stateFor += delta;

    if (this.hand.step(delta) && this.carrying()) {
      this.turnedBack();
    }

    this.advance();
    this.fade(delta);

    const target = this.target();

    this.face = CompanionTouchFaces.toward(this.face, target, 1 - Math.exp(-delta * COMPANION_HANDLING.faceRate));

    const hand = this.carrying() ? { velocity: this.hand.velocity.x, push: this.hand.across } : { velocity: 0, push: 0 };
    const swing = this.swing.step(delta, hand);
    const squash = this.squash.step(delta, this.squashTarget());
    const roll = this.wobble.step(delta, 0);

    return { face: this.face, squash, roll, gaze: this.gaze(), swing, grip: this.grip, lively: this.lively(target) };
  }

  private carrying(): boolean
  {
    return this.state === "carried" || this.state === "shaken";
  }

  private enter(state: CompanionHandlingState): void
  {
    this.state = state;
    this.stateFor = 0;
  }

  private tap(): void
  {
    const { tapGap, tickle, flusterFrom, fluster, tapKick, wobbleKick } = COMPANION_HANDLING;

    this.series = this.clock - this.tappedAt <= tapGap ? this.series + 1 : 1;
    this.tappedAt = this.clock;

    if (this.series >= 2) {
      this.tickle = Math.min(1, this.tickle + tickle);
    }

    if (this.series >= flusterFrom) {
      this.fluster = Math.min(1, this.fluster + fluster);
    }

    // Tapped on a side it tips away from it; tapped in the middle it rocks one way, then the other.
    const side = (this.grip.x - 0.5) * 2;
    const rocking = this.series % 2 === 0 ? 0.6 : -0.6;
    const tip = Math.abs(side) < 0.15 ? rocking : -side;

    this.squash.kick(tapKick);
    this.wobble.kick(tip * wobbleKick);
  }

  /** Each swing back jiggles it like jelly; enough of them, quickly, is a shake. */
  private turnedBack(): void
  {
    const turns = this.hand.turnsBack;

    this.squash.kick(turns % 2 === 0 ? 0.8 : -0.8);
    this.wobble.kick(Math.sign(this.hand.velocity.x) * 1.5);

    if (this.state === "carried" && turns >= COMPANION_HANDLING.shakeTurns) {
      this.enter("shaken");
    }
  }

  private advance(): void
  {
    if (this.state === "shaken" && this.hand.calmFor > COMPANION_HANDLING.shakeCalm) {
      this.dizzy = 1;
      this.enter("carried");
    }

    if (this.state === "landing" && this.stateFor >= COMPANION_HANDLING.landFor) {
      this.enter(this.hovered ? "noticed" : "free");
    }
  }

  private fade(delta: number): void
  {
    this.tickle *= Math.exp(-delta / COMPANION_HANDLING.tickleFade);
    this.fluster *= Math.exp(-delta / COMPANION_HANDLING.flusterFade);
    this.dizzy = Math.max(0, this.dizzy - delta / COMPANION_HANDLING.dizzyFor);
  }

  private target(): CompanionTouchFace
  {
    const carried = this.carrying();

    return CompanionTouchFaces.of({
      state: this.state,
      riding: carried ? Math.min(1, this.stateFor / COMPANION_HANDLING.ridingAfter) : 0,
      rushing: carried ? Math.min(1, this.hand.speed / COMPANION_HANDLING.rushingSpeed) : 0,
      tickled: this.tickle,
      flustered: this.fluster,
      dizzy: this.dizzy,
    });
  }

  private squashTarget(): number
  {
    if (this.state === "pressed") {
      return -COMPANION_HANDLING.pressDepth;
    }

    return this.carrying() ? COMPANION_HANDLING.hang : 0;
  }

  /** Dizzy, its eyes go round; carried, it looks the way it goes and a little up at the hand. */
  private gaze(): Vector | null
  {
    const { dizzyGaze, dizzyTurn, carriedLook, carriedUp } = COMPANION_HANDLING;
    const within = (value: number): number => Math.max(-1, Math.min(1, value));

    if (this.dizzy > 0.25) {
      const reach = dizzyGaze * this.dizzy;

      return { x: reach * Math.cos(this.clock * dizzyTurn), y: reach * Math.sin(this.clock * dizzyTurn) };
    }

    if (this.carrying()) {
      // Screen y grows down; the gaze's y up.
      const { x, y } = this.hand.velocity;

      return { x: within(x * carriedLook), y: within(carriedUp - y * carriedLook) };
    }

    return null;
  }

  private lively(target: CompanionTouchFace): boolean
  {
    const resting = this.state === "free" || this.state === "noticed";
    const moods = this.tickle > 0.01 || this.fluster > 0.01 || this.dizzy > 0;
    const springs = this.squash.settled && this.wobble.settled && this.swing.settled;

    return !resting || moods || !springs || !CompanionTouchFaces.near(this.face, target);
  }
}
