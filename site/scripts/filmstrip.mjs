// Development only: frames of the home page's motion (load, hero to dock, the glow) into shots/motion/.
import { mkdirSync } from "node:fs";
import { chromium } from "playwright-core";

const base = process.argv[2] ?? "http://localhost:4311/droppy/";
const out = "shots/motion";
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ channel: "chrome", args: ["--enable-gpu", "--ignore-gpu-blocklist"] });

for (const reduced of [false, true]) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: reduced ? "reduce" : "no-preference" });
  const tag = reduced ? "-reduced" : "";
  await page.goto(base, { waitUntil: "commit" });
  for (const ms of [150, 500, 1000, 1600, 3200]) {
    await page.waitForTimeout(ms === 150 ? 150 : ms - [150, 500, 1000, 1600, 3200][[150, 500, 1000, 1600, 3200].indexOf(ms) - 1]);
    await page.screenshot({ path: `${out}/load${tag}-${ms}ms.png`, clip: { x: 220, y: 60, width: 1000, height: 560 } });
  }
  for (const y of [0, 150, 300, 450, 700, 1400]) {
    await page.evaluate((top) => scrollTo(0, top), y);
    await page.waitForTimeout(250);
    await page.screenshot({ path: `${out}/dock${tag}-${y}px.png` });
  }
  await page.close();
}

const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.goto(base, { waitUntil: "networkidle" });
await page.evaluate(() => document.querySelector("#computer").scrollIntoView());
await page.waitForTimeout(800);
await page.evaluate(() => document.querySelector("[data-desk-start]").click());
await page.waitForTimeout(2600);
await page.screenshot({ path: `${out}/glow-working.png` });
await page.keyboard.press("Escape");
await page.waitForTimeout(300);
await page.screenshot({ path: `${out}/glow-stopped.png` });
await browser.close();
