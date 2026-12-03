import "../shell";
import "../styles/meet.css";

import { type CompanionLook, LiveCompanion, type SayEmotion } from "../app/LiveCompanion";
import { INTERACTION_NOTICES } from "../app/said";
import { SITE_LOOK } from "../app/siteLook";
import { say } from "../app/speech";
import { label, WARDROBE } from "../app/wardrobe";
import { prefersReducedMotion } from "../shell";

const still = prefersReducedMotion();
const $ = <T extends Element = HTMLElement>(selector: string, root: ParentNode = document): T | null => root.querySelector<T>(selector);

const host = $<HTMLButtonElement>("[data-droppy]");
const react = $("[data-react]");
const told = $("[data-told]");
const dressing = $("[data-dressing]");
let feeling: SayEmotion = "neutral";
let look: CompanionLook = { ...SITE_LOOK };
let calmTimer = 0;

function speak(text: string): void
{
  if (react === null) {
    return;
  }

  react.textContent = text;
  say(react, { still });
}

/** In thirds of the window, as the app names thirds of the screen (`overlay/drag.rs`). */
function third(point: { x: number; y: number }): string
{
  const column = Math.min(2, Math.max(0, Math.floor((point.x / innerWidth) * 3)));
  const row = Math.min(2, Math.max(0, Math.floor((point.y / innerHeight) * 3)));

  return [["top left", "top", "top right"], ["left", "middle", "right"], ["bottom left", "bottom", "bottom right"]][row]![column]!;
}

/** A reaction is held a moment, then the chosen feeling comes back. */
function reactWith(emotion: SayEmotion, line: string, deed: string): void
{
  if (told !== null) {
    told.textContent = INTERACTION_NOTICES.told([deed]);
  }

  droppy?.feel(emotion);
  speak(line);
  window.clearTimeout(calmTimer);
  calmTimer = window.setTimeout(() => droppy?.feel(feeling), 3200);
}

const droppy = host === null ? null : LiveCompanion.create(host, {
  look: SITE_LOOK,
  deeds: {
    clicked: (times) => reactWith(times > 6 ? "annoyed" : "laughing", times > 6 ? "Okay, okay. I felt all of those." : "Hey, that tickles!", INTERACTION_NOTICES.clicked(times)),
    dropped: (shaken, from, to) => {
      if (shaken) {
        reactWith("nauseous", "Whoa. The room is still spinning.", INTERACTION_NOTICES.shaken);
      } else {
        reactWith("surprised", "Wheee. And down I go.", INTERACTION_NOTICES.moved(third(from), third(to)));
      }

      // It goes back to its spot once it has landed, so the wardrobe stays beside it.
      setTimeout(() => droppy?.home(), 700);
    },
  },
});

/* ---------- The wardrobe ---------- */

function tile(name: string, value: string, text: string, checked: boolean): HTMLLabelElement
{
  const choice = document.createElement("label");

  choice.className = "choice";
  choice.innerHTML = `<input type="radio" name="${name}" value="${value}"${checked ? " checked" : ""} /><span></span>`;
  choice.querySelector("span")!.textContent = text;

  return choice;
}

function current(key: string): string
{
  if (key === "feel") {
    return feeling;
  }

  return String((look as unknown as Record<string, unknown>)[key === "tint" ? "tint" : key]);
}

function fill(): void
{
  for (const [panelName, groups] of Object.entries(WARDROBE)) {
    const panel = $(`[data-group="${panelName}"]`);

    if (panel === null) {
      continue;
    }

    panel.replaceChildren();

    for (const group of groups) {
      const set = document.createElement("fieldset");

      set.className = "choices";
      set.innerHTML = `<legend></legend>`;
      set.querySelector("legend")!.textContent = group.title;
      group.options.forEach((option) => set.append(tile(group.key, option, group.key === "feel" ? label(option) : label(option), current(group.key) === option)));
      panel.append(set);
    }
  }
}

fill();

function wear(next: CompanionLook): void
{
  look = next;
  droppy?.setLook(look);

  if (dressing !== null && droppy !== null) {
    dressing.hidden = false;
    const check = (): void => {
      if (droppy.dressed) {
        dressing.hidden = true;
      } else {
        requestAnimationFrame(check);
      }
    };

    requestAnimationFrame(check);
  }
}

$("[data-wardrobe]")?.addEventListener("change", (event) => {
  const input = event.target as HTMLInputElement;
  const value = input.value;

  switch (input.name) {
    case "feel":
      feeling = value as SayEmotion;
      droppy?.feel(feeling);
      speak(FEELING_LINES[feeling] ?? "Like this?");
      break;
    case "shape":
      wear({ ...look, shape: value as CompanionLook["shape"] });
      break;
    case "tint":
      wear({ ...look, tint: value as CompanionLook["tint"] });
      break;
    case "eyes":
      wear({ ...look, eyes: value as CompanionLook["eyes"] });
      break;
    case "face":
      wear({ ...look, face: value as CompanionLook["face"] });
      break;
    case "head":
      wear({ ...look, head: value as CompanionLook["head"] });
      break;
    case "outfit":
      wear({ ...look, outfit: value as CompanionLook["outfit"] });
      break;
  }
});

/** What it says when a feeling is picked: plain lines, illustrative of the feeling. */
const FEELING_LINES: Partial<Record<SayEmotion, string>> = {
  neutral: "Back to normal.",
  happy: "This is nice.",
  excited: "Oh, this is going to be great!",
  curious: "Wait, what’s that?",
  surprised: "Oh! I didn’t see that coming.",
  thoughtful: "Hmm. Let me think about it.",
  sorry: "Sorry, that one’s on me.",
  playful: "Catch me if you can.",
  angry: "That’s not okay.",
  furious: "Who deleted my files?!",
  annoyed: "Again? Really?",
  disgusted: "Ew. Who wrote this code?",
  sick: "I don’t feel so good.",
  scared: "Did you hear that?",
  bored: "Is it over yet?",
  confused: "Wait, which one is it?",
  embarrassed: "Oops. Pretend you didn’t see that.",
  proud: "Tests pass. All of them.",
  nauseous: "Too much spinning.",
  sly: "I have an idea. You’ll like it.",
  mocking: "Oh, sure. That will work.",
  sad: "Oh no.",
  crying: "It was such a good build.",
  worried: "Are you sure about that?",
  loving: "You’re the best.",
  laughing: "Ha! Good one.",
  sleepy: "Five more minutes.",
  determined: "Okay. Let’s do this.",
  relieved: "Phew. That was close.",
};

/* ---------- Tabs: arrow keys move between them ---------- */

const tabs = [...document.querySelectorAll<HTMLButtonElement>("[role=tab]")];

function select(tab: HTMLButtonElement): void
{
  tabs.forEach((other) => {
    const on = other === tab;

    other.setAttribute("aria-selected", String(on));
    other.tabIndex = on ? 0 : -1;
    const panel = document.getElementById(other.getAttribute("aria-controls") ?? "");

    if (panel !== null) {
      panel.hidden = !on;
    }
  });
}

tabs.forEach((tab, index) => {
  tab.addEventListener("click", () => select(tab));
  tab.addEventListener("keydown", (event) => {
    const step = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;

    if (step !== 0) {
      event.preventDefault();
      const next = tabs[(index + step + tabs.length) % tabs.length]!;

      select(next);
      next.focus();
    }
  });
});

/* ---------- Surprise me, and back ---------- */

const pick = <T>(list: readonly T[]): T => list[Math.floor(Math.random() * list.length)]!;

$("[data-surprise]")?.addEventListener("click", () => {
  const options = (panel: string, index: number): readonly string[] => WARDROBE[panel]![index]!.options;
  const animal = Math.random() < 0.45;
  const shape = animal ? pick(WARDROBE["body"]!.slice(1).flatMap((group) => group.options)) : pick(options("body", 0));
  const next: CompanionLook = {
    ...look,
    shape: shape as CompanionLook["shape"],
    tint: pick(options("color", 0)) as CompanionLook["tint"],
    eyes: pick(options("color", 1)) as CompanionLook["eyes"],
    face: (Math.random() < 0.5 ? "none" : pick(options("face", 0))) as CompanionLook["face"],
    head: (Math.random() < 0.3 ? "none" : pick([...options("head", 0), ...(animal ? [] : options("head", 1))])) as CompanionLook["head"],
    outfit: (Math.random() < 0.4 ? "none" : pick(options("outfit", 0))) as CompanionLook["outfit"],
  };

  wear(next);
  fill();
  speak(pick(["How do I look?", "Is this me now?", "Bold choice.", "I like it."]));
});

$("[data-reset]")?.addEventListener("click", () => {
  feeling = "neutral";
  droppy?.feel(feeling);
  wear({ ...SITE_LOOK });
  fill();
  speak("Top hat back on.");
});

/* ---------- The sheets: picking a feeling or a body shows it live ---------- */

document.querySelectorAll<HTMLButtonElement>("[data-sheet-feel]").forEach((button) => {
  button.addEventListener("click", () => {
    feeling = button.dataset["sheetFeel"] as SayEmotion;
    droppy?.feel(feeling);
    fill();
    speak(FEELING_LINES[feeling] ?? "Like this?");
    $("[data-portrait]")?.scrollIntoView({ behavior: still ? "auto" : "smooth", block: "center" });
  });
});

document.querySelectorAll<HTMLButtonElement>("[data-sheet-shape]").forEach((button) => {
  button.addEventListener("click", () => {
    wear({ ...look, shape: button.dataset["sheetShape"] as CompanionLook["shape"] });
    fill();
    speak("Like this?");
    $("[data-portrait]")?.scrollIntoView({ behavior: still ? "auto" : "smooth", block: "center" });
  });
});

if (react !== null) {
  setTimeout(() => say(react, { still }), 500);
}
