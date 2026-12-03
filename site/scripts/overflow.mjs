// Development only: lists elements wider than a phone screen on each page (`node scripts/overflow.mjs [base]`).
import { chromium } from "playwright-core";
const base = process.argv[2] ?? "http://localhost:4311/droppy/";
const browser = await chromium.launch({ channel: "chrome" });
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1.5 });
for (const p of ["", "meet/", "inside/", "download/"]) {
  await page.goto(`${base}${p}`, { waitUntil: "networkidle" });
  await page.waitForTimeout(800);
  const report = await page.evaluate(() => ({
    scroll: document.documentElement.scrollWidth,
    wide: [...document.querySelectorAll("body *")].filter((e) => e.getBoundingClientRect().right > innerWidth + 1 && !e.closest("pre") && getComputedStyle(e).position !== "fixed").slice(0, 6).map((
      e,
    ) => `${e.tagName}.${e.className} ${Math.round(e.getBoundingClientRect().right)}`),
  }));
  console.log(p || "home", JSON.stringify(report));
}
await browser.close();
