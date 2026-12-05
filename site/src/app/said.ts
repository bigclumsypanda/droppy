import { INTERACTION_NOTICES } from "@/Application/Agents/Config/InteractionNotices";
import type { SaidLine } from "@/Views/Models/Voice/Interfaces/SaidLine";
import { SaidSections } from "@/Views/Models/Voice/SaidSections";
import { SectionWaveform } from "@/Views/Models/Voice/SectionWaveform";

export { INTERACTION_NOTICES };

/**
 * The strip under Droppy's words in the app: one section per line said, as wide as its words, drawn as a waveform seeded
 * by the line (a look, not the sound).
 */
export function drawSaidStrip(strip: HTMLElement, lines: readonly string[], key: string): HTMLElement[]
{
  strip.replaceChildren();

  return lines.map((text, index) => {
    const line: SaidLine = { key: `${key}#${index}`, text, spoken: text, emotion: "neutral", at: null };
    const bars = SectionWaveform.of(line);
    const section = document.createElement("div");
    const width = bars.length * 4;
    const path = bars.map((bar, i) => {
      const h = bar * 30;

      return `M${i * 4 + 0.5} ${17 - h / 2}h2.4v${h}h-2.4z`;
    }).join("");

    section.className = "section";
    section.style.flex = `${SaidSections.weight(line)} 1 0`;
    section.innerHTML = `<svg viewBox="0 0 ${width} 34" preserveAspectRatio="none"><path d="${path}"/></svg>`;
    strip.append(section);

    return section;
  });
}
