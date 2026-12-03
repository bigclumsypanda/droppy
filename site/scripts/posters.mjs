// Renders companion stills from the app's own shader (tools/render.html on the dev server, `pnpm dev`) into public/.
import { mkdirSync } from "node:fs";
import { chromium } from "playwright-core";

const DEV = process.env.SITE_DEV ?? "http://localhost:4310/droppy/";
const jobs = JSON.parse(process.argv[2] ?? "[]");
const browser = await chromium.launch({ channel: "chrome", args: ["--enable-gpu", "--ignore-gpu-blocklist"] });
const page = await browser.newPage({ deviceScaleFactor: 1 });

for (const job of jobs) {
  const size = job.size ?? 480;
  mkdirSync(new URL(".", new URL(`../public/${job.out}`, import.meta.url)), { recursive: true });
  await page.setViewportSize({ width: size, height: size });
  const query = new URLSearchParams({ size: String(size), look: JSON.stringify(job.look ?? {}), feel: job.feel ?? "neutral" });
  await page.goto(`${DEV}tools/render.html?${query}`);
  await page.waitForFunction(() => window.__ready === true, null, { timeout: 30000 });
  await page.waitForTimeout(60);
  await page.locator("canvas").screenshot({ path: new URL(`../public/${job.out}`, import.meta.url).pathname.slice(1), omitBackground: true });
  console.log("wrote", job.out);
}

await browser.close();
