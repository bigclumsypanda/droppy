import type { SayEmotion } from "@/Application/Agents/Types/SayEmotion";

import { CompanionBusy } from "./CompanionBusy";
import { CompanionFaceSpring } from "./CompanionFaceSpring";
import { CompanionFeeling } from "./CompanionFeeling";
import { CompanionHop } from "./CompanionHop";
import { CompanionMoodBlend } from "./CompanionMoodBlend";
import { CompanionTouchFaces } from "./CompanionTouchFaces";
import { COMPANION_EXPRESSIONS, COMPANION_FEELING } from "./Config/CompanionExpressionConfig";
import { COMPANION_MOTION, COMPANION_POSES } from "./Config/CompanionMotionConfig";
import type { CompanionBusyFrame } from "./Interfaces/CompanionBusyFrame";
import type { CompanionExpression } from "./Interfaces/CompanionExpression";
import type { CompanionFrame } from "./Interfaces/CompanionFrame";
import type { CompanionInput } from "./Interfaces/CompanionInput";
import type { CompanionPose } from "./Interfaces/CompanionPose";

export class CompanionMotion
{
  private readonly random: () => number;
  private readonly still: boolean;
  private pose: CompanionPose = COMPANION_POSES.idle;
  private face: CompanionExpression = COMPANION_EXPRESSIONS.neutral;
  private readonly spring = new CompanionFaceSpring();
  private readonly hop = new CompanionHop();
  private readonly busy = new CompanionBusy();
  private readonly blend = new CompanionMoodBlend();
  private emotion: SayEmotion = "neutral";
  /** The new feeling once the lids have covered the change. */
  private shown: SayEmotion = "neutral";
  private feelingFor = 0;
  private changedFor = 0;
  private changeSize = 0;
  /** What was left of the last change's duck when the next one came; it dies away under the new one. */
  private startleLeft = 0;
  private winkLeft = 0;
  private time = 0;
  private level = 0;
  private mouth = 0;
  private gaze = { x: 0, y: 0 };
  private glance = { x: 0, y: 0 };
  private glanceIn = 0;
  private blinkIn: number;
  private blinkLeft = 0;

  constructor(options: { readonly random?: () => number; readonly still?: boolean } = {})
  {
    this.random = options.random ?? Math.random;
    this.still = options.still ?? false;
    this.blinkIn = this.between(COMPANION_MOTION.blinkEvery);
  }

  step(delta: number, input: CompanionInput): CompanionFrame
  {
    if (this.still) {
      return this.stillFrame(input);
    }

    this.easePose(delta, COMPANION_POSES[input.phase]);
    this.feel(delta, input);
    this.followVoice(delta, input);
    const busy = this.busy.step(delta, input.busy === true, this.random);
    this.look(delta, input, busy);

    this.time += delta * this.pose.speed;

    const breath = Math.sin(this.time * 1.6);
    const felt = this.feelingFor;
    const bounce = this.face.bounce * Math.abs(Math.sin(felt * Math.PI * COMPANION_FEELING.bounceRate));
    const tremble = this.face.shake * Math.sin(felt * 53) * Math.sin(felt * 31 + 1.3);
    const sway = this.face.sway * Math.sin(felt * Math.PI * 2 * COMPANION_FEELING.swayRate);
    const startle = this.startle();
    const hop = this.hop.step(delta, input.phase === "idle" ? (input.energy ?? 0) : 0, this.random);
    const touch = input.touch;

    return {
      time: this.time,
      level: this.level,
      ripple: this.pose.ripple + this.level * this.pose.gain,
      hue: this.pose.hue,
      swirl: this.pose.swirl,
      lift: 0.03 * breath + this.level * 0.03 + bounce * COMPANION_FEELING.bounceLift + tremble * COMPANION_FEELING.shakeLift + startle * COMPANION_FEELING.startleLift + hop.lift + busy.lift,
      stretch: 1 + 0.022 * Math.sin(this.time * 1.6 + 0.6) + this.level * 0.05 + bounce * 0.03 + startle + hop.stretch + this.face.swell + (touch?.squash ?? 0),
      yaw: this.gaze.x * COMPANION_MOTION.maxYaw + this.face.shake * Math.sin(felt * 47) * COMPANION_FEELING.shakeTurn,
      pitch: this.gaze.y * COMPANION_MOTION.maxPitch + busy.pitch * COMPANION_MOTION.maxPitch + this.face.chin,
      roll: this.pose.roll + this.face.roll + tremble * COMPANION_FEELING.shakeTurn + sway * COMPANION_FEELING.swayRoll + busy.roll + (touch?.roll ?? 0),
      eyes: this.pose.eyes * this.face.eyes * (1 - this.blink(delta)),
      mouth: this.mouth,
      ...this.feeling(),
    };
  }

  private stillFrame(input: CompanionInput): CompanionFrame
  {
    const pose = COMPANION_POSES[input.phase];
    const face = COMPANION_EXPRESSIONS[input.emotion];
    const thinking = input.phase === "thinking";

    return {
      time: 0,
      level: 0,
      ripple: 0,
      hue: pose.hue,
      swirl: pose.swirl,
      lift: 0,
      stretch: 1 + face.swell,
      yaw: 0,
      pitch: (thinking ? COMPANION_MOTION.thinkingGaze.y * COMPANION_MOTION.maxPitch : 0) + face.chin,
      roll: pose.roll + face.roll,
      eyes: pose.eyes * face.eyes,
      mouth: 0,
      ...CompanionFeeling.shown(face, 0),
    };
  }

  /**
   * The clock the bounce, tremble and sway run on never starts over, so going from one swaying feeling to another does
   * not jerk the head.
   */
  private feel(delta: number, input: CompanionInput): void
  {
    const emotion = input.emotion;

    if (emotion !== this.emotion) {
      const target = COMPANION_EXPRESSIONS[emotion];

      // A wink under way runs out by itself, and so does a duck: neither snaps back because the feeling moved on.
      this.startleLeft = this.startle();
      this.emotion = emotion;
      this.changedFor = 0;
      // Calming down is no new feeling: it holds and fades (`CompanionMoodBlend`), without a duck or a blink.
      const calming = emotion === "neutral";

      this.changeSize = calming ? 0 : CompanionFeeling.change(this.face, target);
      this.winkLeft = target.wink ? COMPANION_FEELING.winkFor : this.winkLeft;
      this.blinkIn = calming ? this.blinkIn : Math.min(this.blinkIn, target.wink ? COMPANION_FEELING.winkFor + 0.4 : 0);
    }

    this.feelingFor += delta;
    this.changedFor += delta;
    this.winkLeft = Math.max(0, this.winkLeft - delta);

    if (this.changedFor >= COMPANION_FEELING.coverFor) {
      this.shown = this.emotion;
    }

    // Feelings blend in and out (`CompanionMoodBlend`); the hands' small reactions lie over them, and the spring carries both.
    this.face = this.spring.step(this.face, CompanionTouchFaces.over(this.blend.step(delta, this.shown), input.touch?.face), delta);
  }

  private startle(): number
  {
    if (this.changeSize === 0 && this.startleLeft === 0) {
      return 0;
    }

    const swing = Math.exp(-this.changedFor * COMPANION_FEELING.startleFade) * Math.sin(this.changedFor * COMPANION_FEELING.startleRate);

    return this.startleLeft * Math.exp(-this.changedFor * COMPANION_FEELING.startleRate) - COMPANION_FEELING.startle * this.changeSize * swing;
  }

  private feeling(): ReturnType<typeof CompanionFeeling.shown>
  {
    return CompanionFeeling.shown(this.face, Math.sin(Math.PI * Math.min(1, this.winkLeft / COMPANION_FEELING.winkFor)));
  }

  private easePose(delta: number, target: CompanionPose): void
  {
    const ease = 1 - Math.exp(-delta * COMPANION_MOTION.poseRate);
    const toward = (from: number, to: number): number => from + (to - from) * ease;

    this.pose = {
      ripple: toward(this.pose.ripple, target.ripple),
      gain: toward(this.pose.gain, target.gain),
      speed: toward(this.pose.speed, target.speed),
      hue: toward(this.pose.hue, target.hue),
      swirl: toward(this.pose.swirl, target.swirl),
      eyes: toward(this.pose.eyes, target.eyes),
      roll: toward(this.pose.roll, target.roll),
      attention: toward(this.pose.attention, target.attention),
    };
  }

  private followVoice(delta: number, input: CompanionInput): void
  {
    const heard = Math.min(1, Math.max(0, input.level));
    const said = input.phase === "speaking" ? Math.min(1, heard * 1.6) : 0;

    this.level += (heard - this.level) * (1 - Math.exp(-delta * (heard > this.level ? COMPANION_MOTION.levelRise : COMPANION_MOTION.levelFall)));
    this.mouth += (said - this.mouth) * (1 - Math.exp(-delta * (said > this.mouth ? COMPANION_MOTION.mouthRise : COMPANION_MOTION.mouthFall)));
  }

  private look(delta: number, input: CompanionInput, busy: CompanionBusyFrame): void
  {
    this.glanceIn -= delta;

    if (this.glanceIn <= 0) {
      // Every other glance comes back to the user.
      const away = this.glance.x === 0 && this.glance.y === 0;

      this.glance = away ? { x: (this.random() - 0.5) * 1.2, y: (this.random() - 0.4) * 0.7 } : { x: 0, y: 0 };
      this.glanceIn = this.between(COMPANION_MOTION.glanceEvery);
    }

    let target = input.pointer ?? this.glance;
    const handled = input.touch?.gaze ?? null;

    if (handled !== null) {
      // Carried or dizzy, its hands' state says where it looks.
      target = handled;
    } else if (busy.watching && input.pointer !== null) {
      // Busy, it watches its hands at work whatever the phase.
      target = input.pointer;
    } else if (input.phase === "thinking") {
      target = { x: COMPANION_MOTION.thinkingGaze.x * Math.sin(this.time * COMPANION_MOTION.thinkingGaze.drift), y: COMPANION_MOTION.thinkingGaze.y };
    } else {
      target = { x: target.x * this.pose.attention, y: target.y * this.pose.attention };
    }

    const ease = 1 - Math.exp(-delta * COMPANION_MOTION.gazeRate);

    this.gaze = { x: this.gaze.x + (target.x - this.gaze.x) * ease, y: this.gaze.y + (target.y - this.gaze.y) * ease };
  }

  private blink(delta: number): number
  {
    if (this.blinkLeft > 0) {
      this.blinkLeft = Math.max(0, this.blinkLeft - delta);

      return Math.sin(Math.PI * (1 - this.blinkLeft / COMPANION_MOTION.blinkFor));
    }

    this.blinkIn -= delta;

    if (this.blinkIn <= 0) {
      this.blinkLeft = COMPANION_MOTION.blinkFor;
      this.blinkIn = this.random() < COMPANION_MOTION.doubleBlink ? COMPANION_MOTION.blinkFor + COMPANION_MOTION.doubleBlinkIn : this.between(COMPANION_MOTION.blinkEvery);
    }

    return 0;
  }

  private between(range: readonly [number, number]): number
  {
    return range[0] + this.random() * (range[1] - range[0]);
  }
}
