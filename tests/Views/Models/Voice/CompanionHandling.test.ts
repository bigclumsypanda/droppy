import { describe, expect, it } from "vitest";

import { CompanionHandling } from "@/Views/Models/Voice/CompanionHandling";
import { COMPANION_HANDLING } from "@/Views/Models/Voice/Config/CompanionHandlingConfig";
import type { CompanionTouch } from "@/Views/Models/Voice/Interfaces/CompanionTouch";
import type { CompanionHandlingState } from "@/Views/Models/Voice/Types/CompanionHandlingState";

const FRAME = 1 / 60;
const TOP = { x: 0.5, y: 0.2 };

function run(hands: CompanionHandling, seconds: number, each?: (elapsed: number) => void): CompanionTouch[]
{
  const touches: CompanionTouch[] = [];

  for (let elapsed = 0; elapsed < seconds; elapsed += FRAME) {
    each?.(elapsed);
    touches.push(hands.step(FRAME));
  }

  return touches;
}

function last(touches: readonly CompanionTouch[]): CompanionTouch
{
  const touch = touches.at(-1);

  if (touch === undefined) {
    throw new Error("no frame was stepped");
  }

  return touch;
}

function carried(): CompanionHandling
{
  const hands = new CompanionHandling();

  hands.press(TOP);
  hands.grab();

  return hands;
}

/** Back and forth across at this speed, turning every `every` seconds. */
function shake(hands: CompanionHandling, seconds: number, every = 0.15): CompanionTouch[]
{
  return run(hands, seconds, (elapsed) => hands.carry({ x: Math.floor(elapsed / every) % 2 === 0 ? 8 : -8, y: 0 }));
}

describe("CompanionHandling", () => {
  it.each<{ readonly name: string; readonly act: (hands: CompanionHandling) => void; readonly state: CompanionHandlingState }>([
    { name: "the pointer coming over it", act: (hands) => hands.hover(true), state: "noticed" },
    { name: "the pointer leaving it", act: (hands) => [hands.hover(true), hands.hover(false)], state: "free" },
    { name: "a press", act: (hands) => hands.press(TOP), state: "pressed" },
    { name: "a tap under the pointer", act: (hands) => [hands.hover(true), hands.press(TOP), hands.release()], state: "noticed" },
    { name: "a drag", act: (hands) => [hands.press(TOP), hands.grab()], state: "carried" },
    { name: "a release while carried (only a drop ends a carry)", act: (hands) => [hands.press(TOP), hands.grab(), hands.release()], state: "carried" },
    { name: "a press while carried", act: (hands) => [hands.press(TOP), hands.grab(), hands.press(TOP)], state: "carried" },
    { name: "a drop", act: (hands) => [hands.press(TOP), hands.grab(), hands.drop()], state: "landing" },
    { name: "a drop without a carry", act: (hands) => hands.drop(), state: "free" },
    { name: "a carry without a grab", act: (hands) => hands.carry({ x: 9, y: 0 }), state: "free" },
  ])("goes where $name takes it", ({ act, state }) => {
    const hands = new CompanionHandling();

    act(hands);
    expect(hands.current).toBe(state);
  });

  it("lands, then rests where the pointer is", () => {
    const hands = carried();

    hands.hover(true);
    hands.drop();
    run(hands, COMPANION_HANDLING.landFor + 0.05);
    expect(hands.current).toBe("noticed");
  });

  it("bounces under quick taps instead of holding squashed, and settles once they stop", () => {
    const hands = new CompanionHandling();
    const squashes: number[] = [];

    for (let tap = 0; tap < 6; tap += 1) {
      hands.press({ x: 0.5, y: 0.5 });
      squashes.push(...run(hands, 0.03).map((touch) => touch.squash));
      hands.release();
      squashes.push(...run(hands, 0.07).map((touch) => touch.squash));
    }

    const after = run(hands, 1.5);
    const crossings = squashes.filter((value, index) => index > 0 && Math.sign(value) !== Math.sign(squashes[index - 1] ?? value)).length;

    expect(Math.min(...squashes)).toBeLessThan(-0.04);
    expect(Math.max(...squashes)).toBeGreaterThan(0.02);
    expect(crossings).toBeGreaterThan(4);
    expect(Math.abs(last(after).squash)).toBeLessThan(0.002);
  });

  it("is tickled by a quick series and flustered by a long one, both fading", () => {
    const tapped = (taps: number): CompanionTouch => {
      const hands = new CompanionHandling();
      let touch = hands.step(FRAME);

      for (let tap = 0; tap < taps; tap += 1) {
        hands.press({ x: 0.5, y: 0.5 });
        hands.release();
        touch = last(run(hands, 0.12));
      }

      return touch;
    };

    expect(tapped(1).face.joy).toBeLessThan(0.05);
    expect(tapped(4).face.joy).toBeGreaterThan(0.3);
    expect(tapped(9).face.brow).toBeLessThan(-0.1);

    const hands = new CompanionHandling();

    for (let tap = 0; tap < 4; tap += 1) {
      hands.press({ x: 0.5, y: 0.5 });
      hands.release();
      run(hands, 0.12);
    }

    expect(Math.abs(last(run(hands, 6)).face.joy)).toBeLessThan(0.02);
  });

  it("hangs from the hand: trails the way it is carried, swings back once the hand stops, and never past its limit", () => {
    const hands = carried();
    const going = run(hands, 0.8, () => hands.carry({ x: 4, y: 0 }));
    const stopped = run(hands, 3);
    const swings = [...going, ...stopped].map((touch) => touch.swing);

    expect(last(going).swing).toBeGreaterThan(0.05);
    expect(Math.min(...stopped.map((touch) => touch.swing))).toBeLessThan(0);
    expect(Math.max(...swings.map(Math.abs))).toBeLessThanOrEqual(COMPANION_HANDLING.swing.most);
    expect(Math.abs(last(stopped).swing)).toBeLessThan(0.005);
  });

  it("held below its middle, leans the other way", () => {
    const hands = new CompanionHandling();

    hands.press({ x: 0.5, y: 0.9 });
    hands.grab();

    expect(last(run(hands, 0.8, () => hands.carry({ x: 4, y: 0 }))).swing).toBeLessThan(-0.05);
  });

  it("looks the way it is carried, and is surprised at first, then rides", () => {
    const hands = carried();
    const first = last(run(hands, 0.3, () => hands.carry({ x: 3, y: 0 })));
    const later = last(run(hands, 2.5, () => hands.carry({ x: 3, y: 0 })));

    expect(first.gaze?.x).toBeGreaterThan(0.3);
    expect(first.face.round).toBeGreaterThan(0.15);
    expect(later.face.smile).toBeGreaterThan(first.face.smile);
  });

  it("is shaken by quick turns back, jiggles, and is dizzy once it calms, its eyes going round", () => {
    const hands = carried();
    const shaking = shake(hands, 1.2);

    expect(hands.current).toBe("shaken");
    expect(Math.max(...shaking.map((touch) => Math.abs(touch.roll)))).toBeGreaterThan(0.03);

    const calm = run(hands, 0.6);

    expect(hands.current).toBe("carried");
    expect(last(calm).face.sway).toBeGreaterThan(0.4);

    const gazes = calm.slice(-20).map((touch) => touch.gaze);

    expect(gazes.every((gaze) => gaze !== null)).toBe(true);
    expect(new Set(gazes.map((gaze) => Math.sign(gaze?.x ?? 0))).size).toBe(2);
  });

  it("is not shaken by a long carry with one turn", () => {
    const hands = carried();

    run(hands, 1, () => hands.carry({ x: 6, y: 1 }));
    run(hands, 0.4, () => hands.carry({ x: -6, y: 0 }));

    expect(hands.current).toBe("carried");
  });

  it("shaken and let go, lands dizzy", () => {
    const hands = carried();

    shake(hands, 1.2);
    hands.drop();

    expect(hands.current).toBe("landing");
    expect(last(run(hands, 0.5)).face.queasy).toBeGreaterThan(0.1);
    expect(last(run(hands, COMPANION_HANDLING.dizzyFor + 1)).face.queasy).toBeLessThan(0.01);
  });

  it("asks for no frames once nothing moves", () => {
    const hands = new CompanionHandling();

    hands.press(TOP);
    hands.release();

    expect(last(run(hands, 0.1)).lively).toBe(true);
    expect(last(run(hands, 4)).lively).toBe(false);
  });
});
