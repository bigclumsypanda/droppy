import { Square } from "lucide-react";
import { type MouseEvent, type PointerEvent, useCallback, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import type { SayEmotion } from "@/Application/Agents/Types/SayEmotion";
import type { DroppyFrame } from "@/Application/Ports/Interfaces/DroppyFrame";
import type { DroppyShape } from "@/Application/Ports/Interfaces/DroppyShape";
import type { OverlayPort } from "@/Application/Ports/Interfaces/OverlayPort";
import { ActivityBubble } from "@/Views/Components/Voice/ActivityBubble";
import { FloatingCaption } from "@/Views/Components/Voice/FloatingCaption";
import { NameTag } from "@/Views/Components/Voice/NameTag";
import { VoiceOrb } from "@/Views/Components/Voice/VoiceOrb";
import { cn } from "@/Views/Lib/Cn/cn";
import { CompanionHandling } from "@/Views/Models/Voice/CompanionHandling";
import { COMPANION_FLOATING_SIZE } from "@/Views/Models/Voice/Config/CompanionCameraConfig";
import { DROPPY_PLAIN_CLICKS } from "@/Views/Models/Voice/Config/DroppyNoticeTimes";
import { DroppyTaps } from "@/Views/Models/Voice/DroppyTaps";

/** A press that moves this far is a drag, not a press. */
const DRAG_PIXELS = 4;
/** While its window travels, Droppy leans into the way it goes: this many CSS pixels a second per degree, and at most. */
const LEAN_SPEED = 110;
const LEAN_MAX = 12;
/** How often where Droppy is in its window is looked at again (its name tag turns with it). */
const SHAPES_EVERY_MS = 500;
/** It stretches along the way this much per CSS pixel a second, and at most. */
const STRETCH_SPEED = 1 / 9000;
const STRETCH_MAX = 0.12;
/**
 * The drawn body fills about this share of the orb's square, a little below its middle (its view keeps room above for
 * the hop and the hat): measured on the floating Droppy's own pictures.
 */
const BODY_SHARE = 0.82;
const BODY_LOWER = 0.08;

/**
 * The page sees the pointer only over its own small window, so the native side tells it where it is. Only Droppy's body
 * (and Stop while it works) takes the mouse: the page tells the native side where they are, and clicks elsewhere reach
 * what is under the window.
 */
export function FloatingDroppyPage({ overlay }: { readonly overlay: OverlayPort })
{
  const { t } = useTranslation("voice");
  const [frame, setFrame] = useState<DroppyFrame | null>(null);
  const [controlling, setControlling] = useState(false);
  // A hidden window still counts itself visible: Droppy draws only while its window is shown.
  const [shown, setShown] = useState(false);
  const latest = useRef<DroppyFrame | null>(null);
  const pointer = useRef<{ readonly x: number; readonly y: number } | null>(null);
  const pressed = useRef<{ readonly x: number; readonly y: number } | null>(null);
  const taps = useRef(new DroppyTaps());
  const page = useRef<HTMLDivElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const stop = useRef<HTMLButtonElement>(null);
  const [size, setSize] = useState(100);
  const sizeRef = useRef(size);
  const [hands] = useState(() => new CompanionHandling());
  // Whether the native drag told anything since the grab: without it (no native side) letting go ends the carry.
  const carryTold = useRef(false);

  sizeRef.current = size;
  const [landing, setLanding] = useState(false);

  useEffect(() => {
    const frames = overlay.onDroppyFrame((next) => {
      latest.current = next;
      // Frames are sent only to a shown window: one arriving means Droppy is on screen (a reloaded page missed the event).
      setShown(true);

      // Frames come thirty times a second; the page redraws only when what it shows changed (the orb reads `latest` itself).
      setFrame((current) => {
        const same = current !== null && current.phase === next.phase && current.caption === next.caption && current.activity === next.activity && current.bubble === next.bubble
          && current.opacity === next.opacity && current.bubbleOpacity === next.bubbleOpacity
          && JSON.stringify(current.nameTag) === JSON.stringify(next.nameTag) && JSON.stringify(current.captionWords) === JSON.stringify(next.captionWords)
          && current.captionOpacity === next.captionOpacity
          && current.theme.className === next.theme.className
          && current.theme.style === next.theme.style && JSON.stringify(current.look) === JSON.stringify(next.look);

        return same ? current : next;
      });
    });

    const control = overlay.onDesktopControl(setControlling);

    const visible = overlay.onDroppyShown((on) => {
      setShown(on);
      setLanding(false);
    });

    const landed = overlay.onDroppyLanding(() => setLanding(true));

    const pointed = overlay.onDroppyPointer((next) => {
      pointer.current = next;
    });

    // Carried, it hangs from the hand and swings (`CompanionHandling`); in orb sizes a second, so a bigger Droppy swings alike.
    const carried = overlay.onDroppyCarry((velocity) => {
      carryTold.current = true;

      if (velocity === null) {
        hands.drop();

        return;
      }

      const orb = (COMPANION_FLOATING_SIZE * sizeRef.current) / 100;

      hands.carry({ x: velocity.x / orb, y: velocity.y / orb });
    });

    const sized = overlay.onDroppySettings((settings) => setSize(settings.size));
    // Told before this page listened (it starts later than the main window): asked once.
    void overlay.droppySettings().then((settings) => setSize(settings.size)).catch(() => undefined);

    // Travelling, Droppy leans into its way and stretches a little; standing, it straightens (CSSOM: the release CSP).
    const moving = overlay.onDroppyMotion((velocity) => {
      const element = body.current;

      if (element === null) {
        return;
      }

      const speed = Math.hypot(velocity.x, velocity.y);
      const lean = Math.max(-LEAN_MAX, Math.min(LEAN_MAX, velocity.x / LEAN_SPEED));
      const stretch = Math.min(STRETCH_MAX, speed * STRETCH_SPEED);

      element.style.transform = speed < 1 ? "" : `rotate(${lean.toFixed(2)}deg) scale(${(1 + stretch).toFixed(3)}, ${(1 - stretch * 0.6).toFixed(3)})`;
    });

    return () => {
      void pointed.then((unlisten) => unlisten());
      void carried.then((unlisten) => unlisten());
      void sized.then((unlisten) => unlisten());
      void moving.then((unlisten) => unlisten());
      void frames.then((unlisten) => unlisten());
      void control.then((unlisten) => unlisten());
      void visible.then((unlisten) => unlisten());
      void landed.then((unlisten) => unlisten());
    };
  }, [hands, overlay]);

  useEffect(() => {
    if (frame === null) {
      return;
    }

    // The main window's frame (`windowed`: its border and rounded corners) is not Droppy's.
    document.documentElement.className = `${frame.theme.className.replace(/windowed/gu, "")} droppy-overlay`;
    // The release CSP refuses a style attribute written as markup; the CSSOM is allowed.
    document.documentElement.style.cssText = frame.theme.style;
  }, [frame?.theme.className, frame?.theme.style, frame]);

  // Drawn at the normal size and zoomed to fill the window, which grew or shrank with it.
  useEffect(() => {
    const element = page.current;

    if (element === null) {
      return;
    }

    const scale = size / 100;
    element.style.cssText = `zoom: ${scale}; width: ${100 / scale}vw; height: ${100 / scale}vh;`;
  });

  const level = useCallback(() => latest.current?.level ?? 0, []);
  const mood = useCallback(() => (latest.current?.mood ?? "neutral") as SayEmotion, []);
  const pointerAt = useCallback(() => pointer.current, []);

  const down = (event: PointerEvent): void => {
    // The right button opens Droppy's menu.
    if (event.button !== 0) {
      return;
    }

    pressed.current = { x: event.clientX, y: event.clientY };
  };

  const move = (event: PointerEvent): void => {
    const start = pressed.current;

    if (start !== null && Math.hypot(event.clientX - start.x, event.clientY - start.y) > DRAG_PIXELS) {
      pressed.current = null;
      carryTold.current = false;
      hands.grab();
      void overlay.dragDroppy();
    }
  };

  const up = (): void => {
    if (!carryTold.current) {
      hands.drop();
    }

    if (pressed.current !== null) {
      pressed.current = null;
      void overlay.askMainWindow(taps.current.tap() > DROPPY_PLAIN_CLICKS ? "poke" : "press");
    }
  };

  const menu = (event: MouseEvent): void => {
    event.preventDefault();
    pressed.current = null;
    void overlay.showDroppyMenu();
  };

  const phase = frame?.phase ?? "idle";
  const busy = controlling || phase === "thinking" || phase === "speaking";
  const drawn = frame !== null;

  // Told again whenever it may have moved in its window (its size, Stop shown or gone, the window).
  useEffect(() => {
    let told = "";

    const tell = (): void => {
      const shapes: DroppyShape[] = [];
      const orb = body.current?.getBoundingClientRect();
      const button = stop.current?.getBoundingClientRect();
      // Its name tag is Droppy too: it drags and opens its menu.
      const nameTag = body.current?.querySelector("[data-testid=model-name-tag]")?.getBoundingClientRect();

      if (orb !== undefined && orb.width > 0) {
        const width = orb.width * BODY_SHARE;
        const height = orb.height * BODY_SHARE;

        shapes.push({
          x: Math.round(orb.x + (orb.width - width) / 2),
          y: Math.round(orb.y + (orb.height - height) / 2 + orb.height * BODY_LOWER),
          width: Math.round(width),
          height: Math.round(height),
          round: true,
        });
      }

      for (const box of [button, nameTag]) {
        if (box !== undefined && box.width > 0) {
          shapes.push({ x: Math.round(box.x), y: Math.round(box.y), width: Math.round(box.width), height: Math.round(box.height), round: false });
        }
      }

      const key = JSON.stringify(shapes);

      if (key !== told) {
        told = key;
        void overlay.setDroppyShapes(shapes).catch(() => undefined);
      }
    };

    tell();
    const observer = new ResizeObserver(tell);

    for (const element of [page.current, body.current]) {
      if (element !== null) {
        observer.observe(element);
      }
    }

    window.addEventListener("resize", tell);
    const timer = window.setInterval(tell, SHAPES_EVERY_MS);

    return () => {
      observer.disconnect();
      window.removeEventListener("resize", tell);
      window.clearInterval(timer);
    };
  }, [overlay, busy, size, shown, drawn]);

  // Told it is hidden, the page empties at once: a see-through window keeps its last picture on the screen.
  if (!shown) {
    return null;
  }

  return (
    <div
      ref={page}
      className={cn("group/droppy flex h-screen w-screen flex-col items-center justify-end px-2 pb-2 transition-opacity duration-200 ease-out select-none", landing && "opacity-0")}
      data-testid="floating-droppy"
    >
      <div className="relative flex flex-col items-center">
        <div className="absolute right-full bottom-4 mr-1 flex flex-col gap-1 opacity-0 transition-opacity duration-200 group-hover/droppy:opacity-100 focus-within:opacity-100">
          {busy && (
            <button
              ref={stop}
              type="button"
              className="droppy-glass grid size-7 place-items-center rounded-full text-foreground"
              aria-label={t("floating.stop")}
              title={t("floating.stop")}
              onClick={() => void overlay.askMainWindow("stop")}
            >
              <Square aria-hidden="true" className="size-3 fill-current" />
            </button>
          )}
        </div>
        <div
          ref={body}
          className="cursor-grab rounded-full transition-transform duration-150 ease-out active:cursor-grabbing"
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={up}
          onContextMenu={menu}
          title={t("floating.hint")}
        >
          {frame !== null && (
            <VoiceOrb
              size={COMPANION_FLOATING_SIZE}
              zoom={size / 100}
              phase={phase}
              level={level}
              mood={mood}
              look={frame.look}
              pointerAt={pointerAt}
              busy={controlling}
              handling={hands}
              label={t("floating.hint")}
              heldSide="left"
              opacity={frame.opacity}
              held={<ActivityBubble words={frame.caption === null ? frame.activity : null} look={frame.bubble} side="left" opacity={frame.bubbleOpacity} />}
              {...(frame.nameTag === null ? {} : {
                worn: <NameTag model={frame.nameTag.model} context={frame.nameTag.context} look={frame.bubble} opacity={frame.bubbleOpacity} />,
              })}
              {...(frame.caption === null ? {} : {
                crowned: <FloatingCaption key={frame.caption} words={frame.captionWords} look={frame.bubble} opacity={frame.captionOpacity} />,
              })}
            />
          )}
        </div>
      </div>
    </div>
  );
}
