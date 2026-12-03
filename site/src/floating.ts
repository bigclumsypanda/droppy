import { LiveCompanion, type SayEmotion } from "./app/LiveCompanion";
import { SITE_LOOK } from "./app/siteLook";
import { murmur, readingTime, say, wordsOf } from "./app/speech";
import { prefersReducedMotion } from "./shell";

/**
 * The site's Droppy: one live companion floating in the page's right margin at eye level (its middle a little above
 * the window's middle), over the layout and never moving it. On the home page it starts in the hero's slot and,
 * as the hero scrolls away, flies to that spot.
 */
const still = prefersReducedMotion();
const host = document.querySelector<HTMLButtonElement>("[data-droppy]");
const slot = document.querySelector<HTMLElement>("[data-hero-slot]");
let feelingTimer = 0;
let speakingUntil = 0;
let busyVoice = false;

export const droppy: LiveCompanion | null = host === null ? null : LiveCompanion.create(host, {
  look: SITE_LOOK,
  carriable: true,
  deeds: {
    clicked: (times) => feelFor(times > 6 ? "annoyed" : "laughing", 2600),
    dropped: (shaken) => {
      if (shaken) {
        feelFor("nauseous", 3200);
      }

      // It goes back to its spot once it has landed, so it never stays over the text.
      window.setTimeout(() => droppy?.home(), 1100);
    },
  },
});

export function feelFor(emotion: SayEmotion, ms: number): void
{
  droppy?.feel(emotion);
  window.clearTimeout(feelingTimer);
  feelingTimer = window.setTimeout(() => droppy?.feel("neutral"), ms);
}

/** A real voice is playing (the voice demo): spoken captions leave its mouth alone. */
export function voiceBusy(on: boolean): void
{
  busyVoice = on;
}

/** Shows a line's words as Droppy says them, its mouth moving and its eyes on the line. */
export function speakLine(element: HTMLElement, duration?: number): Promise<void>
{
  const saying = say(element, { still, ...(duration === undefined ? {} : { duration }) });

  if (!still && droppy !== null && !busyVoice) {
    const length = duration ?? readingTime(wordsOf(element).map((word) => word.textContent).join(" "));
    const box = element.getBoundingClientRect();

    droppy.setPhase("speaking");
    droppy.listenTo(murmur());
    droppy.lookAt({ x: box.left + box.width / 2, y: box.top + box.height / 2 });
    speakingUntil = performance.now() + length * 1000;

    void saying.done.then(() => {
      if (performance.now() >= speakingUntil - 50 && !busyVoice) {
        droppy?.setPhase("idle");
        droppy?.listenTo(() => 0);
        droppy?.lookAt(null);
      }
    });
  }

  return saying.done;
}

/** Read from the page's own tokens, so the margin it floats in and the layout's padding agree. */
function token(name: string): number
{
  return Number.parseFloat(getComputedStyle(document.body).getPropertyValue(name)) || 0;
}

if (host !== null && droppy !== null) {
  let drawn = 0;
  let queued = false;

  const place = (): void => {
    queued = false;
    const size = token("--droppy-size");
    const inset = token("--droppy-inset");
    // The margin beside the column, from its right edge to the window's: it floats in the middle of it.
    const wrap = document.querySelector<HTMLElement>("main .wrap, main.wrap");
    const margin = wrap === null ? size + 2 * inset : innerWidth - (wrap.getBoundingClientRect().right - Number.parseFloat(getComputedStyle(wrap).paddingRight));
    const dockX = innerWidth - Math.max(inset, (margin - size) / 2) - size;
    const dockY = innerHeight * 0.42 - size / 2;
    const slotBox = slot?.getBoundingClientRect() ?? null;
    const big = slotBox === null ? size : Math.max(size, slotBox.width);

    // Drawn at its largest size and scaled down, so it stays sharp at both.
    if (drawn !== big) {
      drawn = big;
      host.style.width = `${big}px`;
      host.style.height = `${big}px`;
    }

    let x = dockX;
    let y = dockY;
    let scale = size / big;

    if (slotBox !== null) {
      const travel = Math.max(1, slotBox.height * 0.9);
      const raw = Math.min(1, Math.max(0, scrollY / travel));
      const p = still ? (raw > 0.5 ? 1 : 0) : raw < 0.5 ? 4 * raw * raw * raw : 1 - (-2 * raw + 2) ** 3 / 2;

      x = slotBox.left + (dockX - slotBox.left) * p;
      y = slotBox.top + (dockY - slotBox.top) * p;
      scale = (slotBox.width + (size - slotBox.width) * p) / big;
      host.toggleAttribute("data-travelling", p > 0.02 && p < 0.98);
    }

    host.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) scale(${scale.toFixed(4)})`;
  };

  const queue = (): void => {
    if (!queued) {
      queued = true;
      requestAnimationFrame(place);
    }
  };

  host.classList.add("floating");
  document.body.append(host);
  addEventListener("scroll", queue, { passive: true });
  addEventListener("resize", queue);

  if (slot !== null) {
    new ResizeObserver(queue).observe(slot);
  }

  place();
}
