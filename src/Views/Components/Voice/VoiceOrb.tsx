import { type PointerEvent as ReactPointerEvent, type ReactNode, useEffect, useRef, useState } from "react";

import type { SayEmotion } from "@/Application/Agents/Types/SayEmotion";
import { DEFAULT_COMPANION_LOOK } from "@/Application/Preferences/Config/SpeechPreferenceConfig";
import type { CompanionLook } from "@/Application/Preferences/Interfaces/CompanionLook";

import { cn } from "@/Views/Lib/Cn/cn";
import { CompanionHandling } from "@/Views/Models/Voice/CompanionHandling";
import { CompanionMotion } from "@/Views/Models/Voice/CompanionMotion";
import { CompanionPacer } from "@/Views/Models/Voice/CompanionPacer";
import { CompanionPaletteReader } from "@/Views/Models/Voice/CompanionPaletteReader";
import { CompanionRenderer } from "@/Views/Models/Voice/CompanionRenderer";
import { COMPANION_FLOATING_SIZE } from "@/Views/Models/Voice/Config/CompanionCameraConfig";
import { COMPANION_HANDLING } from "@/Views/Models/Voice/Config/CompanionHandlingConfig";
import { COMPANION_MOTION } from "@/Views/Models/Voice/Config/CompanionMotionConfig";
import { COMPANION_BUFFER } from "@/Views/Models/Voice/Config/CompanionProgramConfig";
import { HeldPlacement } from "@/Views/Models/Voice/HeldPlacement";
import type { CompanionTouch } from "@/Views/Models/Voice/Interfaces/CompanionTouch";
import type { VoicePhase } from "@/Views/Models/Voice/Interfaces/VoiceSnapshot";
import { OrbPainter } from "@/Views/Models/Voice/OrbPainter";

/**
 * Before a frame places it (no WebGL: it stays by the head's upper right). Each moves on a layer of its own: on a
 * see-through window WebKit (macOS) would leave its hard shadow's old edge behind.
 */
const HELD_START = "pointer-events-none absolute top-[12%] left-[62%] z-10 block will-change-transform";
const HELD_START_LEFT = "pointer-events-none absolute top-[12%] right-[62%] z-10 block will-change-transform";
/** It takes the pointer: on the floating Droppy it is dragged with it. */
const WORN_START = "absolute top-[78%] left-[30%] z-10 block will-change-transform";
const CROWNED_START = "pointer-events-none absolute top-0 left-[10%] z-20 block will-change-transform";

/**
 * Motion is read from `level()` and `mood()` every frame, never pushed through React. Without WebGL it is the flat
 * orb (`OrbPainter`); a canvas that got its WebGL context but whose shader would not build stays empty, as it cannot
 * take a 2D context. Drawn only while it can be seen, and less often while it rests (`CompanionPacer`).
 */
export function VoiceOrb({
  phase,
  level,
  mood,
  look = DEFAULT_COMPANION_LOOK,
  size = 168,
  zoom = 1,
  pointerAt,
  busy = false,
  onClick,
  label,
  className,
  held,
  heldSide = "right",
  worn,
  crowned,
  opacity = 1,
  proportional = false,
  handling,
}: {
  readonly phase: VoicePhase;
  /** 0..1, read every frame. */
  readonly level: () => number;
  /** Read every frame. */
  readonly mood: () => SayEmotion;
  readonly look?: CompanionLook;
  readonly size?: number;
  /** How much an ancestor's CSS `zoom` enlarges it: it is drawn at the pixels it is shown at, not stretched. */
  readonly zoom?: number;
  /**
   * In the page's CSS pixels, read every frame, for a page that does not see the pointer itself (Droppy's window over
   * other programs); without it the page's own pointer events tell.
   */
  readonly pointerAt?: () => { readonly x: number; readonly y: number } | null;
  readonly busy?: boolean;
  readonly onClick?: () => void;
  readonly label: string;
  readonly className?: string;
  /** Placed and turned with its head every frame it is drawn. */
  readonly held?: ReactNode;
  readonly heldSide?: "left" | "right";
  /** Pinned to its body and turned with it every frame it is drawn. */
  readonly worn?: ReactNode;
  readonly crowned?: ReactNode;
  readonly opacity?: number;
  /**
   * What it holds and wears keeps the proportions it has on the floating Droppy (`COMPANION_FLOATING_SIZE`), enlarged
   * with a larger companion; otherwise it keeps its own size.
   */
  readonly proportional?: boolean;
  /** The hands' state machine, for a page that also carries it (the floating Droppy); otherwise its own. */
  readonly handling?: CompanionHandling;
})
{
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const phaseRef = useRef(phase);
  const levelRef = useRef(level);
  const moodRef = useRef(mood);
  const lookRef = useRef(look);
  const sizeRef = useRef(size);
  const zoomRef = useRef(zoom);
  const pointerAtRef = useRef(pointerAt);
  const busyRef = useRef(busy);
  // In the page's CSS pixels.
  const pointerRef = useRef<{ readonly x: number; readonly y: number } | null>(null);
  const buttonRef = useRef<HTMLButtonElement | null>(null);
  const [ownHandling] = useState(() => new CompanionHandling());
  const handsRef = useRef(handling ?? ownHandling);
  const heldRef = useRef<HTMLSpanElement | null>(null);
  const proportionalRef = useRef(proportional);
  const wornRef = useRef<HTMLSpanElement | null>(null);
  const crownedRef = useRef<HTMLSpanElement | null>(null);
  const heldSideRef = useRef(heldSide);

  heldSideRef.current = heldSide;
  handsRef.current = handling ?? ownHandling;

  const paintRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    phaseRef.current = phase;
    levelRef.current = level;
    moodRef.current = mood;
    lookRef.current = look;
    proportionalRef.current = proportional;
    sizeRef.current = size;
    zoomRef.current = zoom;
    pointerAtRef.current = pointerAt;
    busyRef.current = busy;
    // Drawn at once, whether or not animation frames are coming (`paint` decides it is owed).
    paintRef.current?.();
  }, [busy, level, look, mood, phase, pointerAt, proportional, size, zoom]);

  useEffect(() => {
    const onMove = (event: PointerEvent): void => {
      pointerRef.current = { x: event.clientX, y: event.clientY };
    };

    const onLeave = (): void => {
      pointerRef.current = null;
    };

    window.addEventListener("pointermove", onMove, { passive: true });
    document.documentElement.addEventListener("pointerleave", onLeave);

    return () => {
      window.removeEventListener("pointermove", onMove);
      document.documentElement.removeEventListener("pointerleave", onLeave);
    };
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;

    if (canvas === null) {
      return;
    }

    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const motion = new CompanionMotion({ still });

    const pacer = new CompanionPacer(() =>
      CompanionPacer.shown({ hidden: document.hidden, focused: document.hasFocus() }, {
        wide: canvas.getBoundingClientRect().width,
        rendered: typeof canvas.checkVisibility !== "function" || canvas.checkVisibility(),
      })
    );

    const renderer = CompanionRenderer.create(canvas);
    const flat = renderer === null ? canvas.getContext("2d") : null;
    let flatColors = OrbPainter.colors(canvas);

    const readColors = (): void => {
      renderer?.colors(CompanionPaletteReader.read(canvas));
      flatColors = OrbPainter.colors(canvas);
    };

    // The theme and the color set are attributes of the document.
    const themeWatch = new MutationObserver(readColors);

    themeWatch.observe(document.documentElement, { attributes: true, attributeFilter: ["class", "style", "data-palette"] });
    readColors();

    let frame = 0;
    let drawnSize = 0;
    let drawnZoom = 0;
    // A parent may hand over an equal look as a new object on every render.
    let drawnLook = "";
    let seenLook: CompanionLook | null = null;
    let seenLookKey = "";
    let last = performance.now();
    let lastTouch: CompanionTouch | null = null;

    /**
     * Not every frame the browser offers is drawn (`CompanionPacer`), but the canvas's first one and one after its size
     * or look changed always are, seen or not, so it never stays blank or stale.
     */
    const paint = (now: number): void => {
      const told = pointerAtRef.current === undefined ? pointerRef.current : pointerAtRef.current();
      const hands = handsRef.current;

      hands.hover(!still && overBody(canvas, told));

      // Listening it hardly moves, and it may listen for a long while: drawn as often as at rest; handled, at the full rate.
      const quiet = phaseRef.current === "idle" || phaseRef.current === "listening";
      const moving = quiet && (lastTouch === null || !lastTouch.lively) ? "resting" : "active";

      if (seenLook !== lookRef.current) {
        seenLook = lookRef.current;
        seenLookKey = JSON.stringify(seenLook);
      }

      const owed = drawnSize !== sizeRef.current || drawnZoom !== zoomRef.current || drawnLook !== seenLookKey;

      if (!pacer.due(now, still ? "still" : moving, owed)) {
        return;
      }

      drawnLook = seenLookKey;

      const delta = Math.min(COMPANION_MOTION.longestStep, (now - last) / 1000);
      last = now;

      if (drawnSize !== sizeRef.current || drawnZoom !== zoomRef.current) {
        // Every sample is ray-marched every frame and the shader softens its own edges over a pixel: a little over one sample
        // a pixel is crisp enough. The pixels are those it is shown at: a zoomed page would stretch a buffer of its own size.
        drawnSize = sizeRef.current;
        drawnZoom = zoomRef.current;

        const { least, most, side } = COMPANION_BUFFER;
        const shown = drawnSize * drawnZoom;
        const ratio = drawnZoom * Math.min(most, Math.max(least, window.devicePixelRatio || 1), Math.max(1, side / shown));

        renderer?.resize(drawnSize, ratio);

        if (flat !== null) {
          canvas.width = Math.round(drawnSize * ratio);
          canvas.height = Math.round(drawnSize * ratio);
          flat.setTransform(ratio, 0, 0, ratio, 0, 0);
        }
      }

      const pointer = told === null ? null : fromCentre(canvas, told.x, told.y);
      const touch = still ? null : hands.step(delta);

      lastTouch = touch;
      turnAbout(buttonRef.current, touch);

      const pose = motion.step(delta, {
        phase: phaseRef.current,
        emotion: moodRef.current(),
        level: levelRef.current(),
        pointer,
        energy: lookRef.current.energy,
        busy: busyRef.current,
        ...(touch === null ? {} : { touch }),
      });

      renderer?.setLook(lookRef.current);
      renderer?.draw(pose);
      const scale = proportionalRef.current ? sizeRef.current / COMPANION_FLOATING_SIZE : 1;

      HeldPlacement.place(heldRef.current, renderer?.bubbleSpot(heldSideRef.current) ?? null, heldSideRef.current, scale);
      HeldPlacement.pin(wornRef.current, renderer?.wornSpot() ?? null, "top", scale);
      HeldPlacement.pin(crownedRef.current, renderer?.crownSpot() ?? null, "bottom", scale);

      if (flat !== null) {
        OrbPainter.paint(flat, drawnSize, { time: pose.time, ripple: pose.ripple * 1.5, glow: pose.level, hue: pose.hue, thinking: pose.swirl > 0.5 }, flatColors);
      }
    };

    const draw = (now: number): void => {
      frame = requestAnimationFrame(draw);
      paint(now);
    };

    // Drawn here and now, not in an animation frame: a window that is not shown gets none.
    paint(performance.now());
    paintRef.current = () => paint(performance.now());
    frame = requestAnimationFrame(draw);

    return () => {
      cancelAnimationFrame(frame);
      paintRef.current = null;
      themeWatch.disconnect();
      renderer?.dispose();
    };
  }, []);

  return (
    <button
      ref={buttonRef}
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      // A mouse press does not take the focus; Droppy wears no focus ring (the user asked for none).
      onMouseDown={(event) => event.preventDefault()}
      onPointerDown={(event) => press(handsRef.current, event)}
      onPointerUp={() => handsRef.current.release()}
      onPointerCancel={() => handsRef.current.release()}
      data-phase={phase}
      className={cn("group relative block shrink-0 rounded-full outline-none", className)}
      style={{ width: size, height: size }}
    >
      <canvas ref={canvasRef} aria-hidden="true" style={{ width: size, height: size, opacity }} className="block" />
      {held !== undefined && <span ref={heldRef} className={heldSide === "right" ? HELD_START : HELD_START_LEFT}>{held}</span>}
      {worn !== undefined && <span ref={wornRef} className={WORN_START}>{worn}</span>}
      {crowned !== undefined && <span ref={crownedRef} className={CROWNED_START}>{crowned}</span>}
    </button>
  );
}

/** Whether the pointer, in the page's CSS pixels, is over the drawn body (a circle about its middle). */
function overBody(canvas: HTMLCanvasElement, pointer: { readonly x: number; readonly y: number } | null): boolean
{
  if (pointer === null) {
    return false;
  }

  const box = canvas.getBoundingClientRect();
  const { middle, reach } = COMPANION_HANDLING;

  return Math.hypot(pointer.x - (box.left + box.width * middle.x), pointer.y - (box.top + box.height * middle.y)) < box.width * reach;
}

/** A press by the left button (or a touch), with where on the companion. */
function press(hands: CompanionHandling, event: ReactPointerEvent<HTMLButtonElement>): void
{
  if (event.button !== 0) {
    return;
  }

  const box = event.currentTarget.getBoundingClientRect();

  hands.press({ x: (event.clientX - box.left) / Math.max(1, box.width), y: (event.clientY - box.top) / Math.max(1, box.height) });
}

/** The whole companion, with what it holds and wears, hangs and swings from the hand (CSSOM: the release CSP). */
function turnAbout(button: HTMLButtonElement | null, touch: CompanionTouch | null): void
{
  if (button === null) {
    return;
  }

  if (touch === null || Math.abs(touch.swing) < 0.0005) {
    button.style.transform = "";

    return;
  }

  button.style.transformOrigin = `${(touch.grip.x * 100).toFixed(1)}% ${(touch.grip.y * 100).toFixed(1)}%`;
  button.style.transform = `rotate(${touch.swing.toFixed(4)}rad)`;
}

/** -1..1 each way (y up), as far as its gaze reaches. */
function fromCentre(canvas: HTMLCanvasElement | null, x: number, y: number): { readonly x: number; readonly y: number } | null
{
  const box = canvas?.getBoundingClientRect();

  if (box === undefined) {
    return null;
  }

  const toward = (offset: number): number => Math.max(-1, Math.min(1, offset / COMPANION_MOTION.pointerReach));

  return { x: toward(x - (box.left + box.width / 2)), y: toward(box.top + box.height / 2 - y) };
}
