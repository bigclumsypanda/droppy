// Development only: draws one companion still (a look and a feeling) for the posters and the feelings sheet.
import type { SayEmotion } from "@/Application/Agents/Types/SayEmotion";
import { DEFAULT_COMPANION_LOOK } from "@/Application/Preferences/Config/SpeechPreferenceConfig";
import { CompanionMotion } from "@/Views/Models/Voice/CompanionMotion";
import { CompanionPaletteReader } from "@/Views/Models/Voice/CompanionPaletteReader";
import { CompanionRenderer } from "@/Views/Models/Voice/CompanionRenderer";

const params = new URLSearchParams(location.search);
const size = Number(params.get("size") ?? 480);
const look = { ...DEFAULT_COMPANION_LOOK, ...JSON.parse(params.get("look") ?? "{}") };
const emotion = (params.get("feel") ?? "neutral") as SayEmotion;
const canvas = document.getElementById("c") as HTMLCanvasElement;

canvas.style.width = `${size}px`;
canvas.style.height = `${size}px`;
const renderer = CompanionRenderer.create(canvas, true)!;
renderer.resize(size, 1);
renderer.colors(CompanionPaletteReader.read(canvas));
renderer.setLook(look);
const motion = new CompanionMotion({ still: true });

const tick = (): void => {
  renderer.draw(motion.step(0.016, { phase: "idle", emotion, level: 0, pointer: null }));

  if (renderer.ready()) {
    renderer.draw(motion.step(0.016, { phase: "idle", emotion, level: 0, pointer: null }));
    (window as unknown as { __ready: boolean }).__ready = true;
  } else {
    requestAnimationFrame(tick);
  }
};

tick();
