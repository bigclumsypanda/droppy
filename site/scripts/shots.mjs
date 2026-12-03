// Screenshots of every page at desktop, laptop and phone widths: `pnpm shots [base-url] [out-dir]`.
import { mkdirSync } from "node:fs";
import { chromium } from "playwright-core";

const base = process.argv[2] ?? "http://localhost:4311/droppy/";
const out = process.argv[3] ?? "shots";
const pages = (process.env.PAGES ?? "home,meet,inside,download").split(",");
const sizes = (process.env.SIZES ?? "desktop:1440x900,laptop:1280x800,phone:390x844").split(",").map((s) => {
  const [name, wh] = s.split(":");
  const [w, h] = wh.split("x").map(Number);
  return { name, w, h };
});
const reduced = process.env.REDUCED === "1";
mkdirSync(out, { recursive: true });

const browser = await chromium.launch({ channel: "chrome", args: ["--enable-gpu", "--ignore-gpu-blocklist"] });

for (const size of sizes) {
  const context = await browser.newContext({
    viewport: { width: size.w, height: size.h },
    deviceScaleFactor: size.w < 600 ? 1.5 : 1,
    reducedMotion: reduced ? "reduce" : "no-preference",
    isMobile: size.w < 600,
    hasTouch: size.w < 600,
  });
  const page = await context.newPage();
  page.on("pageerror", (e) => console.log(`[${size.name}] pageerror:`, e.message));
  page.on("console", (m) => m.type() === "error" && console.log(`[${size.name}] console:`, m.text()));

  for (const name of pages) {
    const url = name === "home" ? base : `${base}${name}/`;
    await page.goto(url, { waitUntil: "networkidle" });
    await page.waitForTimeout(1800);
    const tag = `${name}-${size.name}${reduced ? "-reduced" : ""}`;
    await page.screenshot({ path: `${out}/${tag}-top.png` });

    if (process.env.FULL !== "0") {
      // Walk down so every observer fires, then settle and shoot the whole page from the top.
      const height = await page.evaluate(() => document.documentElement.scrollHeight);
      for (let y = 0; y < height; y += Math.round(size.h * 0.7)) {
        await page.evaluate((top) => window.scrollTo(0, top), y);
        await page.waitForTimeout(350);
      }
      await page.waitForTimeout(4500);
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.waitForTimeout(600);
      await page.screenshot({ path: `${out}/${tag}-full.png`, fullPage: true });
    }
    console.log("shot", tag);
  }
  await context.close();
}
await browser.close();
