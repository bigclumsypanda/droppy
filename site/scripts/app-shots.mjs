// Development only: screenshots of the real interface from the app's `pnpm dev:web` (mock native layer) at :1420.
import { chromium } from "playwright-core";
const out = process.argv[2];
const browser = await chromium.launch({ channel: "chrome", args: ["--enable-gpu", "--ignore-gpu-blocklist"] });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 2 });
await page.goto("http://localhost:1420/", { waitUntil: "networkidle" });
await page.waitForTimeout(2500);
for (let i = 0; i < 3; i++) {
  await page.getByRole("button", { name: /^Next$/ }).last().click();
  await page.waitForTimeout(2500);
}
await page.screenshot({ path: `${out}/app-look.png` });
await page.getByRole("button", { name: /^Start talking$/ }).click().catch(() => {});
await page.waitForTimeout(3000);
await page.screenshot({ path: `${out}/app-chat.png` });
const names = await page.evaluate(() => [...document.querySelectorAll("button,a,[role=tab]")].map((b) => (b.getAttribute("aria-label") || b.textContent || "").trim()).filter(Boolean).slice(0, 80));
console.log(JSON.stringify(names));
for (const name of (process.argv[3] ?? "").split(",").filter(Boolean)) {
  await page.getByRole("button", { name }).first().click().catch((e) => console.log("miss", name));
  await page.waitForTimeout(2500);
  await page.screenshot({ path: `${out}/app-${name.replace(/\W+/g, "-").toLowerCase()}.png` });
}
await browser.close();
