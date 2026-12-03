// One viewport screenshot after scrolling to a selector: node scripts/view.mjs url selector out [WxH] [actions-json]
import { chromium } from "playwright-core";
const [url, selector, out, size = "1440x900", actions = "[]"] = process.argv.slice(2);
const [w, h] = size.split("x").map(Number);
const browser = await chromium.launch({ channel: "chrome", args: ["--enable-gpu", "--ignore-gpu-blocklist"] });
const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: w < 600 ? 2 : 1, isMobile: w < 600, hasTouch: w < 600 });
page.on("pageerror", (e) => console.log("pageerror:", e.message));
page.on("console", (m) => m.type() === "error" && console.log("console:", m.text()));
await page.goto(url, { waitUntil: "networkidle" });
await page.waitForTimeout(800);
if (selector !== "-") {
  await page.evaluate((s) => {
    const el = document.querySelector(s);
    const y = el.getBoundingClientRect().top + scrollY - 90;
    for (let i = 1; i <= 12; i++) {
      setTimeout(() => scrollTo(0, (y * i) / 12), i * 40);
    }
  }, selector);
  await page.waitForTimeout(900);
}
for (const a of JSON.parse(actions)) {
  if (a.click) {
    await page.click(a.click);
  }
  if (a.key) {
    await page.keyboard.press(a.key);
  }
  if (a.wait) {
    await page.waitForTimeout(a.wait);
  }
  if (a.move) {
    await page.mouse.move(a.move[0], a.move[1], { steps: 8 });
  }
  if (a.eval) {
    await page.evaluate(a.eval);
  }
}
await page.waitForTimeout(2500);
await page.screenshot({ path: out });
await browser.close();
