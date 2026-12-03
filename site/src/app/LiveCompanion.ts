/*
 * The only door between the site and the app's own source: the companion on these pages is the one the app draws
 * (the same shader, motion, feelings and hands), imported from `src/` through the `@` alias.
 */
import type { SayEmotion } from "@/Application/Agents/Types/SayEmotion";
import { DEFAULT_COMPANION_LOOK } from "@/Application/Preferences/Config/SpeechPreferenceConfig";
import type { CompanionLook } from "@/Application/Preferences/Interfaces/CompanionLook";
import { CompanionHandling } from "@/Views/Models/Voice/CompanionHandling";
import { CompanionMotion } from "@/Views/Models/Voice/CompanionMotion";
import { CompanionPacer } from "@/Views/Models/Voice/CompanionPacer";
import { CompanionPaletteReader } from "@/Views/Models/Voice/CompanionPaletteReader";
import { CompanionRenderer } from "@/Views/Models/Voice/CompanionRenderer";
import { COMPANION_HANDLING } from "@/Views/Models/Voice/Config/CompanionHandlingConfig";
import { COMPANION_MOTION } from "@/Views/Models/Voice/Config/CompanionMotionConfig";
import { COMPANION_BUFFER } from "@/Views/Models/Voice/Config/CompanionProgramConfig";
import type { VoicePhase } from "@/Views/Models/Voice/Interfaces/VoiceSnapshot";

export type { CompanionLook, SayEmotion, VoicePhase };
export { DEFAULT_COMPANION_LOOK };

export interface CompanionDeeds
{
  /** A series of quick clicks ended, with how many (from 3, as the app counts them). */
  clicked?: (times: number) => void;
  /** Let go of after a drag; `shaken` when it was shaken on the way. */
  dropped?: (shaken: boolean, from: { x: number; y: number }, to: { x: number; y: number }) => void;
}

interface Options
{
  readonly look?: CompanionLook;
  /** The page lets the visitor carry it about (it moves with the pointer while held). */
  readonly carriable?: boolean;
  readonly deeds?: CompanionDeeds;
}

const TAP_GAP_MS = COMPANION_HANDLING.tapGap * 1000;

/**
 * A live companion on a canvas inside `host` (a button). Drawn only while it is on screen; with reduced motion it
 * stands still, as in the app. Returns null without WebGL: the page keeps its poster then.
 */
export class LiveCompanion
{
  readonly host: HTMLElement;
  private readonly canvas: HTMLCanvasElement;
  private readonly renderer: CompanionRenderer;
  private readonly motion: CompanionMotion;
  private readonly hands = new CompanionHandling();
  /** Resting, it is drawn at half the rate, as in the app. */
  private readonly pacer = new CompanionPacer(() => this.onScreen && !document.hidden);
  private lively = false;
  private readonly still: boolean;
  private readonly options: Options;
  private look: CompanionLook;
  private emotion: SayEmotion = "neutral";
  private phase: VoicePhase = "idle";
  private level: () => number = () => 0;
  private busy = false;
  private pointer: { x: number; y: number } | null = null;
  private onScreen = false;
  private frame = 0;
  private last = performance.now();
  private size = 0;
  private shownOnce = false;
  private readonly observer: IntersectionObserver;
  private readonly sizer: ResizeObserver;
  private drag: {
    id: number;
    startX: number;
    startY: number;
    lastX: number;
    lastY: number;
    lastT: number;
    moved: boolean;
    shaken: boolean;
    from: { x: number; y: number };
    offsetX: number;
    offsetY: number;
  } | null = null;
  private taps = 0;
  private tapTimer = 0;

  private constructor(host: HTMLElement, canvas: HTMLCanvasElement, renderer: CompanionRenderer, options: Options)
  {
    this.host = host;
    this.canvas = canvas;
    this.renderer = renderer;
    this.options = options;
    this.look = options.look ?? DEFAULT_COMPANION_LOOK;
    this.still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    this.motion = new CompanionMotion({ still: this.still });
    renderer.colors(CompanionPaletteReader.read(canvas));
    renderer.setLook(this.look);

    this.observer = new IntersectionObserver((entries) => {
      this.onScreen = entries.some((entry) => entry.isIntersecting);
      this.onScreen ? this.start() : this.stop();
    }, { rootMargin: "120px" });
    this.observer.observe(host);
    this.sizer = new ResizeObserver(() => this.resize());
    this.sizer.observe(host);
    this.resize();

    window.addEventListener("pointermove", this.onMove, { passive: true });
    window.addEventListener("pointerdown", this.onTouch, { passive: true });
    document.documentElement.addEventListener("pointerleave", this.onLeave);
    document.addEventListener("visibilitychange", this.onVisibility);
    host.addEventListener("pointerdown", this.onDown);
    host.addEventListener("click", this.onKeyboardClick);
    host.addEventListener("pointerup", this.onUp);
    host.addEventListener("pointercancel", this.onUp);
    host.addEventListener("lostpointercapture", this.onUp);
  }

  static create(host: HTMLElement, options: Options = {}): LiveCompanion | null
  {
    const canvas = host.querySelector("canvas");

    if (canvas === null) {
      return null;
    }

    // Trusting: the first program builds in the background (`ready`), so the page never stalls for the GPU's compiler.
    const renderer = CompanionRenderer.create(canvas, true);

    return renderer === null ? null : new LiveCompanion(host, canvas, renderer, options);
  }

  /** Whether its program is built and a frame has been drawn: the poster can go. */
  get shown(): boolean
  {
    return this.shownOnce;
  }

  /** Whether the program of the look last set is built (a new look shows only then). */
  get dressed(): boolean
  {
    return this.renderer.ready();
  }

  setLook(look: CompanionLook): void
  {
    this.look = look;
    this.renderer.setLook(look);
    this.paint(performance.now(), true);
  }

  getLook(): CompanionLook
  {
    return this.look;
  }

  feel(emotion: SayEmotion): void
  {
    this.emotion = emotion;
    this.paint(performance.now(), true);
  }

  setPhase(phase: VoicePhase): void
  {
    this.phase = phase;
  }

  /** 0..1, read every frame: how loud it is (it speaks with its mouth when the phase is `speaking`). */
  listenTo(level: () => number): void
  {
    this.level = level;
  }

  setBusy(busy: boolean): void
  {
    this.busy = busy;
  }

  /** Where the companion is looking at, in page pixels, instead of the pointer; null gives the pointer back. */
  lookAt(point: { x: number; y: number } | null): void
  {
    this.forcedGaze = point;
  }

  private forcedGaze: { x: number; y: number } | null = null;

  /** Its head's top, in canvas CSS pixels: where a bubble or caption sits. */
  crown(): { x: number; y: number } | null
  {
    const spot = this.renderer.crownSpot();

    return spot === null ? null : { x: spot.x, y: spot.y };
  }

  private start(): void
  {
    if (this.frame === 0) {
      this.last = performance.now();
      this.frame = requestAnimationFrame(this.loop);
    }
  }

  private stop(): void
  {
    cancelAnimationFrame(this.frame);
    this.frame = 0;
  }

  private readonly loop = (now: number): void => {
    this.frame = requestAnimationFrame(this.loop);
    this.paint(now, false);
  };

  private paint(now: number, owed: boolean): void
  {
    if (!owed && (!this.onScreen || document.hidden)) {
      return;
    }

    const quiet = (this.phase === "idle" || this.phase === "listening") && !this.busy && !this.lively && this.drag === null;

    if (!this.pacer.due(now, this.still ? "still" : quiet ? "resting" : "active", owed)) {
      return;
    }

    const delta = Math.min(COMPANION_MOTION.longestStep, Math.max(0, (now - this.last) / 1000));

    this.last = now;
    const told = this.forcedGaze ?? this.pointer;

    this.hands.hover(!this.still && this.overBody(told));
    const touch = this.still ? null : this.hands.step(delta);

    this.lively = touch?.lively ?? false;

    if (touch !== null && Math.abs(touch.swing) > 0.0005) {
      this.canvas.style.transformOrigin = `${(touch.grip.x * 100).toFixed(1)}% ${(touch.grip.y * 100).toFixed(1)}%`;
      this.canvas.style.transform = `rotate(${touch.swing.toFixed(4)}rad)`;
    } else if (this.canvas.style.transform !== "") {
      this.canvas.style.transform = "";
    }

    const pose = this.motion.step(delta, {
      phase: this.phase,
      emotion: this.emotion,
      level: this.level(),
      pointer: told === null ? null : this.fromCentre(told),
      energy: this.look.energy,
      busy: this.busy,
      ...(touch === null ? {} : { touch }),
    });

    this.renderer.draw(pose);

    if (!this.shownOnce && this.renderer.ready() && this.renderer.crownSpot() !== null) {
      this.shownOnce = true;
      this.host.dataset["live"] = "true";
    }
  }

  private resize(): void
  {
    const size = Math.round(this.host.getBoundingClientRect().width);

    if (size <= 0 || size === this.size) {
      return;
    }

    this.size = size;
    const { least, most, side } = COMPANION_BUFFER;
    const ratio = Math.min(most, Math.max(least, window.devicePixelRatio || 1), Math.max(1, side / size));

    this.renderer.resize(size, ratio);
    this.paint(performance.now(), true);
  }

  private overBody(pointer: { x: number; y: number } | null): boolean
  {
    if (pointer === null) {
      return false;
    }

    const box = this.canvas.getBoundingClientRect();
    const { middle, reach } = COMPANION_HANDLING;

    return Math.hypot(pointer.x - (box.left + box.width * middle.x), pointer.y - (box.top + box.height * middle.y)) < box.width * reach;
  }

  private fromCentre(point: { x: number; y: number }): { x: number; y: number }
  {
    const box = this.canvas.getBoundingClientRect();
    const toward = (offset: number): number => Math.max(-1, Math.min(1, offset / COMPANION_MOTION.pointerReach));

    return { x: toward(point.x - (box.left + box.width / 2)), y: toward(box.top + box.height / 2 - point.y) };
  }

  /** On a touch screen there is no pointer to follow: it looks at the last touch for a moment, then away. */
  private readonly onTouch = (event: PointerEvent): void => {
    if (event.pointerType === "mouse") {
      return;
    }

    this.pointer = { x: event.clientX, y: event.clientY };
    window.clearTimeout(this.touchTimer);
    this.touchTimer = window.setTimeout(() => {
      if (this.drag === null) {
        this.pointer = null;
      }
    }, 2600);
  };

  private touchTimer = 0;

  private readonly onMove = (event: PointerEvent): void => {
    if (event.pointerType === "mouse" || this.drag !== null) {
      this.pointer = { x: event.clientX, y: event.clientY };
    }
    const drag = this.drag;

    if (drag === null || event.pointerId !== drag.id) {
      return;
    }

    const dx = event.clientX - drag.startX;
    const dy = event.clientY - drag.startY;

    if (!drag.moved && Math.hypot(dx, dy) > 6) {
      drag.moved = true;
      this.hands.grab();
      this.host.dataset["carried"] = "true";
    }

    if (!drag.moved) {
      return;
    }

    const dt = Math.max(1, event.timeStamp - drag.lastT) / 1000;
    const size = Math.max(1, this.size);
    const vx = (event.clientX - drag.lastX) / dt / size;

    // A hard turn back while moving fast is a shake, as the app hears it.
    if (Math.abs(vx) > 6 && this.lastVx !== 0 && Math.sign(vx) !== Math.sign(this.lastVx) && Math.abs(this.lastVx) > 6) {
      drag.shaken = true;
    }

    this.lastVx = vx;
    this.hands.carry({ x: vx, y: (event.clientY - drag.lastY) / dt / size });
    drag.lastX = event.clientX;
    drag.lastY = event.clientY;
    drag.lastT = event.timeStamp;

    if (this.options.carriable === true) {
      this.host.style.translate = `${dx + drag.offsetX}px ${dy + drag.offsetY}px`;
    }
  };

  private lastVx = 0;

  private readonly onLeave = (): void => {
    this.pointer = null;
  };

  private readonly onVisibility = (): void => {
    this.last = performance.now();
  };

  private readonly onDown = (event: PointerEvent): void => {
    if (event.button !== 0 || this.still) {
      return;
    }

    const box = this.host.getBoundingClientRect();
    const held = this.host.style.translate.split(" ").map((part) => Number.parseFloat(part) || 0);

    this.hands.press({ x: (event.clientX - box.left) / Math.max(1, box.width), y: (event.clientY - box.top) / Math.max(1, box.height) });
    this.host.setPointerCapture(event.pointerId);
    this.lastVx = 0;
    this.drag = {
      id: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      lastX: event.clientX,
      lastY: event.clientY,
      lastT: event.timeStamp,
      moved: false,
      shaken: false,
      from: { x: event.clientX, y: event.clientY },
      offsetX: held[0] ?? 0,
      offsetY: held[1] ?? 0,
    };
  };

  private readonly onUp = (event: PointerEvent): void => {
    const drag = this.drag;

    if (drag === null || event.pointerId !== drag.id) {
      return;
    }

    this.drag = null;
    delete this.host.dataset["carried"];

    if (drag.moved) {
      this.hands.drop();
      this.options.deeds?.dropped?.(drag.shaken, drag.from, { x: event.clientX, y: event.clientY });

      return;
    }

    this.hands.release();
    this.countTap();
  };

  /** Enter or Space on the focused companion is a poke, as a click is. */
  private readonly onKeyboardClick = (event: MouseEvent): void => {
    if (event.detail !== 0 || this.still) {
      return;
    }

    this.hands.press(COMPANION_HANDLING.middle);
    window.setTimeout(() => {
      this.hands.release();
      this.countTap();
    }, 90);
  };

  private countTap(): void
  {
    this.taps += 1;
    window.clearTimeout(this.tapTimer);
    this.tapTimer = window.setTimeout(() => {
      // The app tells a series from the third click on (`DroppyTaps`).
      if (this.taps >= 3) {
        this.options.deeds?.clicked?.(this.taps);
      }

      this.taps = 0;
    }, TAP_GAP_MS + 250);
  }

  /** Back to where the page put it. */
  home(): void
  {
    this.host.dataset["homing"] = "";
    this.host.style.translate = "";
    window.setTimeout(() => delete this.host.dataset["homing"], 700);
  }

  dispose(): void
  {
    this.stop();
    this.observer.disconnect();
    this.sizer.disconnect();
    window.removeEventListener("pointermove", this.onMove);
    window.removeEventListener("pointerdown", this.onTouch);
    document.documentElement.removeEventListener("pointerleave", this.onLeave);
    document.removeEventListener("visibilitychange", this.onVisibility);
    this.renderer.dispose();
  }
}
