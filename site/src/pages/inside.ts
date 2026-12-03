import "../shell";
import "../floating";
import "../styles/inside.css";

import { readingTime, say, WordTimeline } from "../app/speech";
import { prefersReducedMotion } from "../shell";

const still = prefersReducedMotion();
const input = document.querySelector<HTMLInputElement>("[data-timeline-input]");
const bar = document.querySelector<HTMLElement>("[data-timeline-bar]");
const said = document.querySelector<HTMLElement>("[data-timeline-said]");
const play = document.querySelector<HTMLButtonElement>("[data-timeline-play]");

/** The app's own word timing (WordTimeline), drawn as a bar: each word's share of the sentence. */
function draw(): void
{
  if (input === null || bar === null || said === null) {
    return;
  }

  const text = input.value.trim() || " ";
  const duration = readingTime(text);
  const words = WordTimeline.of(text, duration);

  bar.replaceChildren();
  words.forEach((word, index) => {
    const end = words[index + 1]?.start ?? duration;
    const cell = document.createElement("span");

    cell.style.flex = `${end - word.start} 1 0`;
    cell.textContent = word.text;
    cell.title = `${word.start.toFixed(2)} s`;
    bar.append(cell);
  });
  said.textContent = text;
}

input?.addEventListener("input", draw);
play?.addEventListener("click", () => {
  if (said !== null) {
    say(said, { still });
  }
});
draw();

/* The contents mark the section being read. */
const links = new Map([...document.querySelectorAll<HTMLAnchorElement>(".toc a")].map((link) => [link.hash.slice(1), link]));
const spy = new IntersectionObserver((entries) => {
  for (const entry of entries) {
    if (entry.isIntersecting) {
      links.forEach((link, id) => link.setAttribute("aria-current", String(id === entry.target.id)));
    }
  }
}, { rootMargin: "-30% 0px -60% 0px" });

document.querySelectorAll<HTMLElement>(".doc-body section[id]").forEach((section) => spy.observe(section));
