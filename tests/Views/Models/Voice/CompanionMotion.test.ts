import { describe, expect, it } from "vitest";

import { CompanionMoodBlend } from "@/Views/Models/Voice/CompanionMoodBlend";
import { CompanionMotion } from "@/Views/Models/Voice/CompanionMotion";
import { COMPANION_EXPRESSIONS } from "@/Views/Models/Voice/Config/CompanionExpressionConfig";
import { COMPANION_TOUCH_REST } from "@/Views/Models/Voice/Config/CompanionHandlingConfig";
import { COMPANION_MOTION, COMPANION_POSES } from "@/Views/Models/Voice/Config/CompanionMotionConfig";
import type { CompanionFrame } from "@/Views/Models/Voice/Interfaces/CompanionFrame";
import type { CompanionInput } from "@/Views/Models/Voice/Interfaces/CompanionInput";

const FRAME = 1 / 60;

function run(motion: CompanionMotion, seconds: number, input: CompanionInput): CompanionFrame[]
{
  const frames: CompanionFrame[] = [];

  for (let elapsed = 0; elapsed < seconds; elapsed += FRAME) {
    frames.push(motion.step(FRAME, input));
  }

  return frames;
}

function last(frames: readonly CompanionFrame[]): CompanionFrame
{
  const frame = frames.at(-1);

  if (frame === undefined) {
    throw new Error("the motion produced no frame");
  }

  return frame;
}

describe("CompanionMotion", () => {
  it("eases into the pose of the phase instead of jumping to it", () => {
    const motion = new CompanionMotion({ random: () => 0.5 });
    const first = motion.step(FRAME, { phase: "listening", emotion: "neutral", level: 0, pointer: null });
    const settled = last(run(motion, 2, { phase: "listening", emotion: "neutral", level: 0, pointer: null }));

    expect(first.hue).toBeGreaterThan(0);
    expect(first.hue).toBeLessThan(0.2);
    expect(settled.hue).toBeCloseTo(COMPANION_POSES.listening.hue, 2);
    expect(settled.roll).toBeCloseTo(COMPANION_POSES.listening.roll, 2);
  });

  it("opens its mouth only to its own voice", () => {
    const heard = last(run(new CompanionMotion({ random: () => 0.5 }), 1, { phase: "listening", emotion: "neutral", level: 0.8, pointer: null }));
    const said = last(run(new CompanionMotion({ random: () => 0.5 }), 1, { phase: "speaking", emotion: "neutral", level: 0.8, pointer: null }));

    expect(heard.mouth).toBeCloseTo(0, 3);
    expect(heard.level).toBeGreaterThan(0.7);
    expect(said.mouth).toBeGreaterThan(0.9);
  });

  it("turns its head to the pointer, and never past its reach", () => {
    const motion = new CompanionMotion({ random: () => 0.5 });
    const frame = last(run(motion, 3, { phase: "idle", emotion: "neutral", level: 0, pointer: { x: 1, y: -1 } }));

    expect(frame.yaw).toBeCloseTo(COMPANION_MOTION.maxYaw, 2);
    expect(frame.pitch).toBeCloseTo(-COMPANION_MOTION.maxPitch, 2);
  });

  it("looks straight at the user while it speaks, wherever the pointer is, and still blinks", () => {
    // A blink half-way through the range of waits, and no second one right after it.
    const motion = new CompanionMotion({ random: () => 0.5 });
    const wait = (COMPANION_MOTION.blinkEvery[0] + COMPANION_MOTION.blinkEvery[1]) / 2;
    const frames = run(motion, wait + COMPANION_MOTION.blinkFor + 1, { phase: "speaking", emotion: "neutral", level: 0.5, pointer: { x: 1, y: 1 } });
    const settled = last(frames);

    expect(Math.abs(settled.yaw)).toBeLessThan(0.01);
    expect(Math.abs(settled.pitch)).toBeLessThan(0.01);
    expect(Math.min(...frames.map((frame) => frame.eyes))).toBeLessThan(0.2);
    expect(settled.eyes).toBeCloseTo(1, 1);
  });

  it("keeps its own time when it is drawn only a few times a second", () => {
    const motion = new CompanionMotion({ random: () => 0 });
    const frames: CompanionFrame[] = [];

    // Four frames a second for six seconds: a blink is over by the next frame, never held for seconds.
    for (let elapsed = 0; elapsed < 6; elapsed += 0.25) {
      frames.push(motion.step(Math.min(COMPANION_MOTION.longestStep, 0.25), { phase: "idle", emotion: "neutral", level: 0, pointer: null }));
    }

    const shut = frames.filter((frame) => frame.eyes < 0.5).length;

    expect(shut).toBeLessThanOrEqual(2);
  });

  it("looks up while it thinks, wherever the pointer is", () => {
    const motion = new CompanionMotion({ random: () => 0.5 });
    const frame = last(run(motion, 3, { phase: "thinking", emotion: "neutral", level: 0, pointer: { x: 0, y: -1 } }));

    expect(frame.pitch).toBeGreaterThan(0.2);
    expect(frame.swirl).toBeCloseTo(1, 2);
  });

  it("blinks: the eyes close and open again within the blink", () => {
    // The first blink is due after the shortest wait; every later one after the longest.
    let draws = 0;

    const random = (): number => {
      draws += 1;

      return draws === 1 ? 0 : 1;
    };

    const motion = new CompanionMotion({ random });
    const frames = run(motion, COMPANION_MOTION.blinkEvery[0] + COMPANION_MOTION.blinkFor + 0.2, { phase: "idle", emotion: "neutral", level: 0, pointer: null });
    const eyes = frames.map((frame) => frame.eyes);

    expect(Math.min(...eyes)).toBeLessThan(0.15);
    expect(last(frames).eyes).toBeCloseTo(1, 2);
  });

  it("stands still with reduced motion and only takes the pose of the phase", () => {
    const motion = new CompanionMotion({ still: true });
    const frames = run(motion, 1, { phase: "listening", emotion: "neutral", level: 1, pointer: { x: 1, y: 1 } });

    expect(new Set(frames.map((frame) => JSON.stringify(frame))).size).toBe(1);
    expect(last(frames)).toMatchObject({ time: 0, level: 0, mouth: 0, yaw: 0, hue: COMPANION_POSES.listening.hue, eyes: COMPANION_POSES.listening.eyes });
  });

  it("now and then blinks twice in a row", () => {
    // The first wait is the shortest; three draws go to its first glance; the one after the first blink asks for a second at once.
    const draws = [0, 1, 1, 1, 0];
    const motion = new CompanionMotion({ random: () => draws.shift() ?? 1 });
    const frames = run(motion, COMPANION_MOTION.blinkEvery[0] + 2 * COMPANION_MOTION.blinkFor + COMPANION_MOTION.doubleBlinkIn + 0.3, { phase: "idle", emotion: "neutral", level: 0, pointer: null });
    const shut = frames.map((frame) => frame.eyes < 0.3);
    const blinks = shut.filter((closed, index) => closed && shut[index - 1] !== true).length;

    expect(blinks).toBe(2);
  });

  it("takes the feeling of the words being said onto its face, and lets it go", () => {
    const motion = new CompanionMotion({ random: () => 0.99 });
    const calm = last(run(motion, 0.5, { phase: "speaking", emotion: "neutral", level: 0.3, pointer: null }));
    const happy = last(run(motion, 1, { phase: "speaking", emotion: "happy", level: 0.3, pointer: null }));
    const sorry = last(run(motion, 1.5, { phase: "speaking", emotion: "sorry", level: 0.3, pointer: null }));
    const after = last(run(motion, 7, { phase: "idle", emotion: "neutral", level: 0, pointer: null }));

    expect(calm).toMatchObject({ smile: 1, joy: 0, slant: 0, blush: 1, round: 0, wink: 0 });
    expect(happy.smile).toBeGreaterThan(1.4);
    expect(happy.joy).toBeGreaterThan(0.65);
    expect(happy.blush).toBeGreaterThan(1.6);
    expect(sorry.smile).toBeLessThan(-0.6);
    expect(sorry.slant).toBeGreaterThan(0.25);
    expect(after.smile).toBeCloseTo(1, 1);
    expect(after.joy).toBeCloseTo(0, 1);
  });

  it("blinks as a feeling comes, winks when it is playful and bounces when it is excited", () => {
    const motion = new CompanionMotion({ random: () => 0.99 });

    run(motion, 0.3, { phase: "speaking", emotion: "neutral", level: 0.3, pointer: null });

    const curious = run(motion, 0.4, { phase: "speaking", emotion: "curious", level: 0.3, pointer: null });

    expect(Math.min(...curious.map((frame) => frame.eyes))).toBeLessThan(0.3);
    expect(last(curious).roll).toBeGreaterThan(0.1);

    const playful = run(motion, 1.2, { phase: "speaking", emotion: "playful", level: 0.3, pointer: null });

    expect(Math.max(...playful.map((frame) => frame.wink))).toBeGreaterThan(0.95);
    expect(last(playful).wink).toBe(0);

    const excited = run(motion, 1, { phase: "speaking", emotion: "excited", level: 0, pointer: null });
    const lifts = excited.slice(-30).map((frame) => frame.lift);

    expect(Math.max(...lifts) - Math.min(...lifts)).toBeGreaterThan(0.03);
  });

  it("eases into a new feeling: the old face is held under the lids, the new one comes in, barely swings past and settles", () => {
    const motion = new CompanionMotion({ random: () => 0.99 });

    run(motion, 0.5, { phase: "speaking", emotion: "neutral", level: 0, pointer: null });

    const coming = run(motion, 1.5, { phase: "speaking", emotion: "surprised", level: 0, pointer: null });
    const widest = Math.max(...coming.map((frame) => frame.eyes));

    // Two frames in, the lids are coming down and the face has not moved yet.
    expect(coming[1]).toMatchObject({ smile: 1, round: 0 });
    expect(coming[1]?.eyes).toBeLessThan(1);
    expect(widest).toBeGreaterThan(1.29);
    expect(widest).toBeLessThan(1.4);
    expect(last(coming).eyes).toBeCloseTo(1.3, 2);
    expect(last(coming).round).toBeCloseTo(1, 2);
  });

  it("keeps rage for seconds after its words, then cools down slowly, the red last, never a feature past all or nothing", () => {
    const motion = new CompanionMotion({ random: () => 0.99 });

    run(motion, 1.5, { phase: "speaking", emotion: "furious", level: 0, pointer: null });

    const calming = run(motion, 9, { phase: "speaking", emotion: "neutral", level: 0, pointer: null });
    const at = (seconds: number): CompanionFrame | undefined => calming[Math.round(seconds / FRAME)];

    // Held whole for seconds after the words; then half way between; the red drains after the frown.
    const hold = CompanionMoodBlend.hold("furious");
    const release = CompanionMoodBlend.duration(COMPANION_EXPRESSIONS.furious, "neutral");

    expect(at(hold - 0.2)?.smile).toBeLessThan(-0.9);
    expect(at(hold - 0.2)?.flush).toBeGreaterThan(0.85);
    expect(at(hold + release / 2)?.smile).toBeGreaterThan(-0.4);
    expect(at(hold + release / 2)?.smile).toBeLessThan(0.6);
    expect(at(hold + release * 0.75)?.flush).toBeGreaterThan(at(hold + release * 0.75)?.glare ?? 1);
    expect(Math.min(...calming.map((frame) => Math.min(frame.bare, frame.glare, frame.lid)))).toBe(0);
    expect(last(calming).smile).toBeCloseTo(1, 1);
    expect(last(calming).flush).toBeLessThan(0.02);
  });

  it("goes from rage to joy slowly and from anger to fury at once", () => {
    const angryThen = (emotion: "happy" | "furious", seconds: number): CompanionFrame => {
      const motion = new CompanionMotion({ random: () => 0.99 });

      run(motion, 1.5, { phase: "speaking", emotion: "angry", level: 0, pointer: null });

      return last(run(motion, seconds, { phase: "speaking", emotion, level: 0, pointer: null }));
    };

    expect(angryThen("furious", 0.7).bare).toBeGreaterThan(0.9);
    expect(angryThen("happy", 0.7).smile).toBeLessThan(0.5);
    expect(angryThen("happy", 3.5).smile).toBeGreaterThan(1.4);
  });

  it("ducks and springs back by as much as the feeling is new", () => {
    const stretches = (emotion: "curious" | "furious"): number[] => {
      const motion = new CompanionMotion({ random: () => 0.99 });

      run(motion, 1.5, { phase: "speaking", emotion: "happy", level: 0, pointer: null });

      const before = motion.step(FRAME, { phase: "speaking", emotion: "happy", level: 0, pointer: null }).stretch;

      return run(motion, 0.5, { phase: "speaking", emotion, level: 0, pointer: null }).map((frame) => frame.stretch - before);
    };

    const big = stretches("furious");
    const small = stretches("curious");

    expect(Math.min(...big.slice(0, 12))).toBeLessThan(-0.04);
    expect(Math.max(...big.slice(12))).toBeGreaterThan(0.01);
    expect(Math.min(...small.slice(0, 12))).toBeGreaterThan(-0.04);
  });

  it("keeps swaying in step when one swaying feeling follows another", () => {
    const motion = new CompanionMotion({ random: () => 0.99 });
    const sick = last(run(motion, 2.6, { phase: "speaking", emotion: "sick", level: 0, pointer: null }));
    const bored = motion.step(FRAME, { phase: "speaking", emotion: "bored", level: 0, pointer: null });

    expect(Math.abs(sick.roll)).toBeGreaterThan(0.05);
    expect(Math.abs(bored.roll - sick.roll)).toBeLessThan(0.02);
  });

  it("glares and goes red when angry, and bares its teeth and shakes when furious", () => {
    const motion = new CompanionMotion({ random: () => 0.99 });
    const angry = last(run(motion, 1, { phase: "speaking", emotion: "angry", level: 0.3, pointer: null }));

    expect(angry.smile).toBeLessThan(-0.6);
    expect(angry.glare).toBeGreaterThan(0.7);
    expect(angry.flush).toBeGreaterThan(0.45);
    expect(angry.bare).toBeCloseTo(0, 2);

    const furious = run(motion, 1.5, { phase: "speaking", emotion: "furious", level: 0, pointer: null });
    const yaws = furious.slice(-30).map((frame) => frame.yaw);

    expect(last(furious).bare).toBeGreaterThan(0.95);
    expect(last(furious).flush).toBeGreaterThan(0.85);
    expect(Math.max(...yaws) - Math.min(...yaws)).toBeGreaterThan(0.04);
  });

  it("draws itself up with its chin raised when proud, and shrinks and bows when embarrassed", () => {
    const motion = new CompanionMotion({ random: () => 0.99 });
    const calm = last(run(motion, 1.5, { phase: "speaking", emotion: "neutral", level: 0, pointer: null }));
    const proud = last(run(motion, 2, { phase: "speaking", emotion: "proud", level: 0, pointer: null }));

    expect(proud.pitch - calm.pitch).toBeGreaterThan(0.1);
    expect(proud.joy).toBeGreaterThan(0.85);

    const embarrassed = last(run(motion, 2, { phase: "speaking", emotion: "embarrassed", level: 0, pointer: null }));

    expect(embarrassed.pitch - calm.pitch).toBeLessThan(-0.07);
    expect(proud.stretch - embarrassed.stretch).toBeGreaterThan(0.05);
    expect(embarrassed.blush).toBeGreaterThan(2.2);
    expect(embarrassed.flush).toBeGreaterThan(0.1);
  });

  it("holds a feeling's bow, height and narrowed eye when kept still", () => {
    const still = (emotion: CompanionInput["emotion"]): CompanionFrame => new CompanionMotion({ still: true }).step(FRAME, { phase: "speaking", emotion, level: 0.5, pointer: null });

    expect(still("proud")).toMatchObject({ pitch: 0.13, stretch: 1.05, wink: 0 });
    expect(still("embarrassed")).toMatchObject({ pitch: -0.1, stretch: 0.955 });
    expect(still("sly")).toMatchObject({ wink: 0.3, lift: 0 });
  });

  it("shows a darker feeling's face, without trembling, when kept still", () => {
    const frame = last(run(new CompanionMotion({ still: true }), 0.5, { phase: "speaking", emotion: "disgusted", level: 0.5, pointer: null }));

    expect(frame).toMatchObject({ yaw: 0, lift: 0, grimace: 0.9, queasy: 0.3 });
  });

  it("hops by itself only at rest, and only as lively as it was made", () => {
    const rest: CompanionInput = { phase: "idle", emotion: "neutral", level: 0, pointer: null };
    const highest = (input: CompanionInput): number => Math.max(...run(new CompanionMotion({ random: () => 0.5 }), 12, input).map((frame) => frame.lift));

    expect(highest({ ...rest, energy: 1 })).toBeGreaterThan(highest(rest) + 0.05);
    expect(highest({ ...rest, energy: 0 })).toBeCloseTo(highest(rest), 6);
    expect(highest({ ...rest, phase: "speaking", energy: 1 })).toBeCloseTo(highest({ ...rest, phase: "speaking" }), 6);
  });

  it("lays what the hands do over its feeling: squash, wobble, where it looks and a touch of the face", () => {
    const rest: CompanionInput = { phase: "idle", emotion: "neutral", level: 0, pointer: null };
    const plain = last(run(new CompanionMotion({ random: () => 0.5 }), 2, rest));
    const touch = { face: { ...COMPANION_TOUCH_REST, round: 0.4 }, squash: -0.08, roll: 0.1, gaze: { x: 1, y: 0 }, swing: 0, grip: { x: 0.5, y: 0.5 }, lively: true };
    const touched = last(run(new CompanionMotion({ random: () => 0.5 }), 2, { ...rest, touch }));

    expect(touched.stretch - plain.stretch).toBeCloseTo(-0.08, 2);
    expect(touched.roll - plain.roll).toBeCloseTo(0.1, 2);
    expect(touched.yaw).toBeCloseTo(COMPANION_MOTION.maxYaw, 2);
    expect(touched.round).toBeCloseTo(0.4, 2);
  });

  it("keeps a feeling through a line said without one, and takes a new feeling at once", () => {
    const motion = new CompanionMotion({ random: () => 0.99 });

    run(motion, 1.5, { phase: "speaking", emotion: "sad", level: 0, pointer: null });

    const between = last(run(motion, 1.5, { phase: "speaking", emotion: "neutral", level: 0, pointer: null }));
    const happy = last(run(motion, 3, { phase: "speaking", emotion: "happy", level: 0, pointer: null }));

    expect(between.smile).toBeLessThan(-0.8);
    expect(between.tears).toBeGreaterThan(0.3);
    expect(happy.smile).toBeGreaterThan(1.4);
  });
});
