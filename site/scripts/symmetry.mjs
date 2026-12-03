// Development only: measures the content column's distance from both window edges, and where Droppy docks.
import { chromium } from "playwright-core";
const base = process.argv[2] ?? "http://localhost:4311/droppy/";
const pages = (process.env.PAGES ?? "home").split(",");
const browser = await chromium.launch({ channel: "chrome", args: ["--enable-gpu", "--ignore-gpu-blocklist"] });
for (const w of [1440, 768, 375]) {
  const page = await browser.newPage({ viewport: { width: w, height: w < 600 ? 812 : 900 }, isMobile: w < 600, hasTouch: w < 600 });
  for (const name of pages) {
    await page.goto(name === "home" ? base : `${base}${name}/`, { waitUntil: "networkidle" });
    await page.evaluate(() => scrollTo(0, 2400));
    await page.waitForTimeout(700);
    const m = await page.evaluate(() => {
      const rows = [...document.querySelectorAll("main .wrap, main.wrap, .footer .wrap")].map((el) => {
        const r = el.getBoundingClientRect();
        const cs = getComputedStyle(el);
        return { left: Math.round(r.left + parseFloat(cs.paddingLeft)), right: Math.round(innerWidth - (r.right - parseFloat(cs.paddingRight))) };
      });
      const uniq = [...new Set(rows.map((r) => `${r.left}/${r.right}`))];
      const d = document.querySelector("[data-droppy]")?.getBoundingClientRect();
      const nav = document.querySelector(".nav").getBoundingClientRect();
      return {
        content: uniq,
        nav: `${Math.round(nav.left)}/${Math.round(innerWidth - nav.right)}`,
        droppy: d ? { left: Math.round(d.left), right: Math.round(innerWidth - d.right), size: Math.round(d.width), centerY: Math.round(((d.top + d.height / 2) / innerHeight) * 100) + "%" } : null,
        scrollWidth: document.documentElement.scrollWidth,
      };
    });
    console.log(w, name, JSON.stringify(m));
  }
  await page.close();
}
await browser.close();
