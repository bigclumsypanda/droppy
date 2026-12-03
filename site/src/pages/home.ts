import "../shell";
import "../styles/home.css";

import { drawSaidStrip } from "../app/said";
import { say, wordsOf } from "../app/speech";
import audioIndex from "../data/audio.json";
import { droppy, feelFor, speakLine, voiceBusy } from "../floating";
import { detectSystem, prefersReducedMotion } from "../shell";

const BASE = import.meta.env.BASE_URL;
const still = prefersReducedMotion();
const $ = <T extends Element = HTMLElement>(selector: string, root: ParentNode = document): T | null => root.querySelector<T>(selector);
const wait = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

/* ---------- Lines Droppy says: headings spoken when they come into view ---------- */

// The hint by the hero's companion goes once the visitor has touched it.
document.querySelector("[data-droppy]")?.addEventListener("pointerdown", () => $(".hero-hint")?.setAttribute("data-done", ""), { once: true });

const hero = $("[data-say-hero]");

if (hero !== null) {
  // Spoken once the face is up (or at once, if the shader is slow), so the first words land with it.
  wordsOf(hero);
  hero.setAttribute("data-speaking", "");
  const start = (): void => void speakLine(hero);
  void document.fonts.ready.then(() => setTimeout(start, still ? 0 : 450));
}

const heard = new WeakSet<Element>();
const sayObserver = new IntersectionObserver((entries) => {
  for (const entry of entries) {
    if (entry.isIntersecting && !heard.has(entry.target)) {
      heard.add(entry.target);
      sayObserver.unobserve(entry.target);
      // Headings are said briskly, so nobody waits to read them.
      const text = (entry.target.textContent ?? "").trim();
      void speakLine(entry.target as HTMLElement, Math.min(2.2, Math.max(1, text.length / 26)));
    }
  }
}, { threshold: 0.9, rootMargin: "0px 0px -12% 0px" });

document.querySelectorAll<HTMLElement>("[data-say]").forEach((element) => {
  if (!still) {
    wordsOf(element);
    element.setAttribute("data-speaking", "");
  }

  sayObserver.observe(element);
});

/* ---------- Voice: the app's real recordings, captions on the audio's clock ---------- */

type Clip = { duration: number; sentences: { start: number; end: number }[] };
const clips = audioIndex as Record<string, Clip>;
const SAMPLE_LINE = "Hi! This is how I will sound. Do you like this voice?";
const EFFECT_LINE = "Sure, I opened the folder and found three files. The second one has the notes from Tuesday, and the last one is the budget we talked about.";
const DUCK_DB = -13;
let voicePlaying = false;

function voiceDeck(): void
{
  const deck = $("[data-voice-deck]");

  if (deck === null) {
    return;
  }

  const caption = $("[data-voice-caption]", deck)!;
  const strip = $("[data-said-strip]", deck)!;
  const play = $<HTMLButtonElement>("[data-voice-play]", deck)!;
  const playLabel = $("[data-voice-play-label]", deck)!;
  const iconPlay = $("[data-icon-play]", deck)!;
  const iconStop = $("[data-icon-stop]", deck)!;
  const duck = $<HTMLButtonElement>("[data-voice-duck]", deck)!;
  const duckNote = $("[data-duck-note]", deck)!;
  let context: AudioContext | null = null;
  let gain: GainNode | null = null;
  let analyser: AnalyserNode | null = null;
  let source: AudioBufferSourceNode | null = null;
  let cancel: (() => void) | null = null;
  const buffers = new Map<string, Promise<AudioBuffer>>();

  const chosen = (): string => $<HTMLInputElement>("input[name=voice]:checked", deck)?.value ?? "voice-ava";
  const lineOf = (id: string): string => (id.startsWith("ava-") ? EFFECT_LINE : SAMPLE_LINE);
  const sentencesOf = (text: string): string[] => text.match(/[^.!?]+[.!?]+/g)?.map((part) => part.trim()) ?? [text];

  const showLine = (id: string): HTMLElement[] => {
    const text = lineOf(id);

    if (caption.textContent !== text) {
      caption.textContent = text;
    }

    return drawSaidStrip(strip, sentencesOf(text), id);
  };

  let sections = showLine(chosen());

  const load = (id: string): Promise<AudioBuffer> => {
    let buffer = buffers.get(id);

    if (buffer === undefined) {
      buffer = fetch(`${BASE}audio/${id}.mp3`).then((response) => response.arrayBuffer()).then((bytes) => context!.decodeAudioData(bytes));
      buffers.set(id, buffer);
    }

    return buffer;
  };

  const stop = (): void => {
    source?.stop();
    source = null;
    cancel?.();
    cancel = null;
    voicePlaying = false;
    voiceBusy(false);
    play.setAttribute("aria-pressed", "false");
    playLabel.textContent = "Play";
    iconPlay.hidden = false;
    iconStop.hidden = true;
    duck.disabled = true;
    sections.forEach((section) => section.removeAttribute("data-sounding"));
    droppy?.setPhase("idle");
    droppy?.listenTo(() => 0);
  };

  const start = async (): Promise<void> => {
    context ??= new AudioContext();
    await context.resume();

    if (gain === null) {
      gain = context.createGain();
      analyser = context.createAnalyser();
      analyser.fftSize = 512;
      gain.connect(analyser).connect(context.destination);
    }

    const id = chosen();
    const clip = clips[id];
    sections = showLine(id);
    playLabel.textContent = "Loading…";
    const buffer = await load(id);

    if (clip === undefined) {
      return;
    }

    stop();
    const node = context.createBufferSource();
    node.buffer = buffer;
    node.connect(gain);
    const startedAt = context.currentTime + 0.05;
    node.start(startedAt);
    source = node;
    voicePlaying = true;
    voiceBusy(true);
    play.setAttribute("aria-pressed", "true");
    playLabel.textContent = "Stop";
    iconPlay.hidden = true;
    iconStop.hidden = false;
    duck.disabled = false;

    const lead = clip.sentences[0]?.start ?? 0;
    const end = clip.sentences.at(-1)?.end ?? clip.duration;
    const clock = (): number => context!.currentTime - startedAt - lead;
    const saying = say(caption, { duration: Math.max(0.5, end - lead), clock, still });

    cancel = saying.cancel;

    // The section under way glows, as the app's sounding section does.
    const words = sentencesOf(lineOf(id)).map((text) => text.length);
    const total = words.reduce((a, b) => a + b, 0);
    const bounds: number[] = [];
    words.reduce((at, length) => {
      bounds.push(at + length / total);

      return at + length / total;
    }, 0);

    const samples = new Uint8Array(analyser!.fftSize);
    const level = (): number => {
      analyser!.getByteTimeDomainData(samples);
      let sum = 0;

      for (const value of samples) {
        const centered = (value - 128) / 128;
        sum += centered * centered;
      }

      return Math.min(1, Math.sqrt(sum / samples.length) * 4.2);
    };

    droppy?.setPhase("speaking");
    droppy?.listenTo(level);

    const glow = (): void => {
      if (source !== node) {
        return;
      }

      const share = Math.min(1, Math.max(0, clock() / Math.max(0.5, end - lead)));
      const index = bounds.findIndex((bound) => share <= bound);

      sections.forEach((section, i) => (i === index ? section.setAttribute("data-sounding", "") : section.removeAttribute("data-sounding")));
      requestAnimationFrame(glow);
    };

    requestAnimationFrame(glow);
    node.addEventListener("ended", () => {
      if (source === node) {
        stop();
        say(caption, { still: true });
      }
    });
  };

  play.addEventListener("click", () => {
    if (voicePlaying) {
      stop();
      say(caption, { still: true });
    } else {
      void start();
    }
  });

  deck.addEventListener("change", (event) => {
    if ((event.target as HTMLInputElement).name !== "voice") {
      return;
    }

    if (voicePlaying || context !== null) {
      void start();
    } else {
      sections = showLine(chosen());
    }
  });

  const level = 10 ** (DUCK_DB / 20);
  const press = (event: PointerEvent | KeyboardEvent): void => {
    if (duck.disabled || gain === null || context === null || ("key" in event && event.key !== " " && event.key !== "Enter")) {
      return;
    }

    event.preventDefault();
    duck.setAttribute("data-held", "");
    gain.gain.cancelScheduledValues(context.currentTime);
    gain.gain.setTargetAtTime(level, context.currentTime, 0.03);
    duckNote.textContent = "Its voice dips about 13 dB while you speak, and comes back once you’re done.";
    droppy?.feel("curious");
  };
  const release = (): void => {
    if (gain === null || context === null || !duck.hasAttribute("data-held")) {
      return;
    }

    duck.removeAttribute("data-held");
    gain.gain.cancelScheduledValues(context.currentTime);
    gain.gain.setTargetAtTime(1, context.currentTime, 0.12);
    droppy?.feel("neutral");
  };

  duck.addEventListener("pointerdown", press);
  duck.addEventListener("keydown", press);
  duck.addEventListener("pointerup", release);
  duck.addEventListener("pointerleave", release);
  duck.addEventListener("keyup", release);
  duck.addEventListener("blur", release);
}

voiceDeck();

/* ---------- Whiteboard: each line said, then its drawing ---------- */

function boardTurn(): void
{
  const turn = $("[data-board-turn]");
  const git = $<SVGSVGElement>("[data-git]");
  const replay = $<HTMLButtonElement>("[data-board-replay]");

  if (turn === null || git === null) {
    return;
  }

  const lines = [...turn.querySelectorAll<HTMLElement>("[data-says] li")];
  const steps = [...git.querySelectorAll<SVGGElement>(".step")];
  let run = 0;

  const play = async (): Promise<void> => {
    const mine = ++run;

    if (still) {
      return;
    }

    git.setAttribute("data-drawing", "");
    steps.forEach((step) => step.removeAttribute("data-drawn"));
    lines.forEach((line) => line.setAttribute("data-waiting", ""));

    for (const [index, line] of lines.entries()) {
      if (mine !== run) {
        return;
      }

      line.removeAttribute("data-waiting");
      const bubble = line.querySelector<HTMLElement>(".said")!;
      const done = speakLine(bubble);

      await wait(500);
      steps[index]?.setAttribute("data-drawn", "");
      await done;
      await wait(450);
    }
  };

  new IntersectionObserver((entries, observer) => {
    if (entries.some((entry) => entry.isIntersecting)) {
      observer.disconnect();
      void play();
    }
  }, { threshold: 0.45 }).observe(turn);

  replay?.addEventListener("click", () => void play());
}

boardTurn();

/* ---------- Folder: a turn, its tools behind the Security switches ---------- */

const REFUSALS: Record<string, string> = {
  read: "I can’t look inside the folder: reading files is switched off for this project.",
  run: "I couldn’t run the tests: running commands is switched off for this project. Want to run pnpm test yourself?",
  search: "The search is switched off, so I went by the code alone. Fixed: the date helper used your local time zone, and the tests expect UTC.",
  edit: "I found it, but editing files is switched off here. In src/dates.ts, use getUTCDate instead of getDate.",
};

function workTurn(): void
{
  const work = $("[data-work]");

  if (work === null) {
    return;
  }

  const steps = [...work.querySelectorAll<HTMLLIElement>("[data-steps] li")];
  const said = $("[data-work-said]", work)!;
  const replay = $<HTMLButtonElement>("[data-work-replay]", work)!;
  const outs = steps.map((step) => step.querySelector(".out")?.textContent ?? "");
  const original = said.textContent ?? "";
  let run = 0;

  const play = async (): Promise<void> => {
    const mine = ++run;
    const off = new Set([...work.querySelectorAll<HTMLInputElement>("[data-switch]")].filter((input) => !input.checked).map((input) => input.dataset["switch"]));
    let refused: string | null = null;

    steps.forEach((step, index) => {
      step.removeAttribute("data-refused");
      step.removeAttribute("data-now");
      step.toggleAttribute("data-waiting", !still);
      const out = step.querySelector(".out");

      if (out !== null) {
        out.textContent = outs[index] ?? "";
      }
    });
    said.closest(".work-said")?.toggleAttribute("hidden", !still);

    for (const step of steps) {
      if (mine !== run) {
        return;
      }

      const tool = step.dataset["tool"] ?? "";

      step.removeAttribute("data-waiting");
      step.setAttribute("data-now", "");
      droppy?.setBusy(true);
      await wait(still ? 0 : 620);
      step.removeAttribute("data-now");

      if (off.has(tool)) {
        step.setAttribute("data-refused", "");
        let out = step.querySelector(".out");

        if (out === null) {
          out = document.createElement("span");
          out.className = "out";
          step.append(out);
        }

        out.textContent = "switched off";
        refused ??= tool;

        // Without reading or running there is nothing more to go on.
        if (tool !== "search") {
          steps.slice(steps.indexOf(step) + 1).forEach((rest) => rest.setAttribute("data-waiting", ""));
          break;
        }
      }
    }

    droppy?.setBusy(false);
    said.textContent = refused === null ? original : REFUSALS[refused] ?? original;
    said.closest(".work-said")?.removeAttribute("hidden");
    await speakLine(said);
  };

  new IntersectionObserver((entries, observer) => {
    if (entries.some((entry) => entry.isIntersecting)) {
      observer.disconnect();
      void play();
    }
  }, { threshold: 0.4 }).observe(work);

  replay.addEventListener("click", () => void play());
}

workTurn();

/* ---------- Computer use: the glow, a hand-like pointer, Esc ---------- */

const PACKING = ["Charger", "Rain jacket", "Hiking boots", "Snacks for the drive"];
const PACKED = ["Passport"];

function desk(): void
{
  const screen = $("[data-desk-screen]");

  if (screen === null) {
    return;
  }

  const win = $("[data-desk-window]", screen)!;
  const list = $("[data-desk-list]", screen)!;
  const glow = $("[data-desk-glow]", screen)!;

  // The glow lines the visitor's window, not the picture.
  document.body.append(glow);
  const cursor = $<SVGElement>("[data-desk-cursor]", screen)!;
  const buddy = $("[data-desk-buddy]", screen)!;
  const startButton = $<HTMLButtonElement>("[data-desk-start]")!;
  const status = $("[data-desk-status]")!;
  let working = false;
  let run = 0;
  let pointer = { x: 0.78, y: 0.68 };

  const put = (x: number, y: number): void => {
    pointer = { x, y };
    cursor.style.translate = `${(x * screen.clientWidth).toFixed(1)}px ${(y * screen.clientHeight).toFixed(1)}px`;
  };

  put(pointer.x, pointer.y);

  /** A hand's path: a curve that overshoots a little and settles, slower at both ends. */
  const move = async (x: number, y: number, mine: number): Promise<boolean> => {
    const from = pointer;
    const bend = { x: (from.x + x) / 2 + (y - from.y) * 0.25, y: (from.y + y) / 2 - (x - from.x) * 0.25 };
    const ms = still ? 0 : 520 + Math.hypot(x - from.x, y - from.y) * 700;
    const begun = performance.now();

    while (true) {
      if (mine !== run) {
        return false;
      }

      const t = ms === 0 ? 1 : Math.min(1, (performance.now() - begun) / ms);
      const e = t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
      const over = Math.sin(Math.PI * e) * 0.012;
      const px = (1 - e) ** 2 * from.x + 2 * (1 - e) * e * bend.x + e * e * x + over;
      const py = (1 - e) ** 2 * from.y + 2 * (1 - e) * e * bend.y + e * e * y;

      put(px, py);

      if (t >= 1) {
        return true;
      }

      await new Promise(requestAnimationFrame);
    }
  };

  const stop = (byUser: boolean): void => {
    if (!working) {
      return;
    }

    run += 1;
    working = false;
    glow.hidden = true;
    buddy.style.translate = "";
    startButton.disabled = false;
    startButton.textContent = "Let Droppy work again";
    list.querySelector(".caret")?.classList.remove("caret");
    status.textContent = byUser ? "You took over, so Droppy stopped." : "Done. Droppy hands the computer back.";

    if (byUser) {
      feelFor("surprised", 1600);
    }
  };

  const work = async (): Promise<void> => {
    const mine = ++run;

    working = true;
    startButton.disabled = true;
    list.replaceChildren(...PACKED.map((item) => Object.assign(document.createElement("li"), { textContent: item })));
    glow.hidden = false;
    status.textContent = "Droppy is working in Notes. Press Esc to stop it.";
    buddy.style.translate = "0 -120%";

    if (!(await move(0.3, 0.33, mine))) {
      return;
    }

    for (const item of PACKING) {
      const li = document.createElement("li");

      li.className = "caret";
      list.append(li);

      for (const char of item) {
        if (mine !== run) {
          return;
        }

        li.textContent += char;
        await wait(still ? 0 : 55 + Math.random() * 60);
      }

      li.classList.remove("caret");
      await wait(still ? 0 : 220);
    }

    if (await move(0.78, 0.68, mine)) {
      stop(false);
    }
  };

  startButton.addEventListener("click", () => void work());
  // Out of sight, it hands the computer back rather than glowing over another chapter.
  new IntersectionObserver((entries) => {
    if (entries.every((entry) => !entry.isIntersecting)) {
      stop(false);
    }
  }).observe(screen);
  addEventListener("keydown", (event) => {
    if (event.key === "Escape" && working) {
      stop(true);
    }
  });
  // Reaching for the mouse in the program it works in stops it, as in the app.
  win.addEventListener("pointermove", (event) => {
    if (event.pointerType === "mouse" && working) {
      stop(true);
    }
  });
  addEventListener("resize", () => put(pointer.x, pointer.y));
}

desk();

/* ---------- Knock: tap Ctrl three times ---------- */

function knock(): void
{
  const launcher = $("[data-launcher]");
  const form = $<HTMLFormElement>("[data-launcher-form]");
  const input = $<HTMLInputElement>("[data-launcher-input]");
  const taps = [...document.querySelectorAll<HTMLElement>("[data-taps] i")];
  const open = $<HTMLButtonElement>("[data-knock-open]");

  if (launcher === null || form === null || input === null) {
    return;
  }

  // Without a keyboard there is nothing to knock with: the bar opens from the button.
  if (matchMedia("(pointer: coarse)").matches && !matchMedia("(any-pointer: fine)").matches) {
    const prompt = $("[data-knock-prompt]");

    if (prompt !== null) {
      prompt.textContent = "On a computer you’d knock with a key. Here, tap to open the bar.";
    }

    if (open !== null) {
      open.textContent = "Open the bar";
    }
  }

  if (detectSystem() === "mac") {
    const hint = launcher.querySelector(".launcher-hint");

    if (hint !== null) {
      hint.textContent = "Enter to ask, Shift+Enter with a screenshot, ⌘+Enter in a new chat. Droppy answers out loud.";
    }
  }

  let count = 0;
  let lastUp = 0;
  let clean = true;
  let opener: HTMLElement | null = null;

  const show = (from: HTMLElement | null): void => {
    opener = from;
    launcher.hidden = false;
    form.querySelector(".launcher-reply")?.remove();
    input.value = "";
    input.focus();
  };

  const hide = (): void => {
    launcher.hidden = true;
    opener?.focus();
  };

  const light = (): void => taps.forEach((tap, index) => tap.toggleAttribute("data-on", index < count));

  addEventListener("keydown", (event) => {
    if (event.key !== "Control") {
      clean = false;
    }

    if (event.key === "Escape" && !launcher.hidden) {
      hide();
    }

    // The bar is a dialog with one field: Tab stays in it.
    if (event.key === "Tab" && !launcher.hidden) {
      event.preventDefault();
      input.focus();
    }
  });

  addEventListener("keyup", (event) => {
    if (event.key !== "Control") {
      return;
    }

    const now = performance.now();

    count = clean && now - lastUp < 450 ? count + 1 : 1;
    clean = true;
    lastUp = now;
    light();

    if (count >= 3) {
      count = 0;
      setTimeout(light, 300);
      show(document.activeElement as HTMLElement | null);
    }
  });

  open?.addEventListener("click", () => show(open));
  launcher.addEventListener("pointerdown", (event) => {
    if (event.target === launcher) {
      hide();
    }
  });

  form.addEventListener("submit", (event) => {
    event.preventDefault();

    if (input.value.trim().length === 0) {
      return;
    }

    form.querySelector(".launcher-reply")?.remove();
    const reply = document.createElement("p");

    reply.className = "launcher-reply";
    reply.innerHTML = `<span class="said no-tail">I’m only a website, so I can’t answer that here. Download me and ask again.</span>`;
    form.append(reply);
    void speakLine(reply.querySelector(".said")!);
    feelFor("sorry", 2600);
  });
}

knock();

/* ---------- The film, in the hero: a poster, one clear button, sound only when asked ---------- */

declare const __HAS_FILM__: boolean;

function film(): void
{
  const figure = $("[data-film]");
  const video = $<HTMLVideoElement>("[data-film-video]");
  const button = $<HTMLButtonElement>("[data-film-play]");
  const length = $("[data-film-length]");

  if (figure === null || video === null || button === null) {
    return;
  }

  if (!__HAS_FILM__) {
    figure.hidden = true;

    return;
  }

  video.src = `${BASE}film/droppy.mp4`;
  video.addEventListener("loadedmetadata", () => {
    if (length !== null && Number.isFinite(video.duration)) {
      const seconds = Math.round(video.duration);

      length.textContent = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
    }
  });

  button.addEventListener("click", () => {
    video.controls = true;
    button.hidden = true;
    void video.play();
    video.focus();
    // While the film plays, Droppy watches it.
    const box = video.getBoundingClientRect();

    droppy?.lookAt({ x: box.left + box.width / 2, y: box.top + box.height / 2 });
  });

  video.addEventListener("pause", () => droppy?.lookAt(null));
  video.addEventListener("ended", () => {
    droppy?.lookAt(null);
    feelFor("happy", 2500);
  });
}

film();
