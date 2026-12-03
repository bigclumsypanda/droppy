// Development only: renders public/og.png (1200x630) from tools/og.html on the dev server.
import { chromium } from "playwright-core";
const browser = await chromium.launch({ channel: "chrome" });
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
await page.goto(`${process.env.SITE_DEV ?? "http://localhost:4310/droppy/"}tools/og.html`, { waitUntil: "networkidle" });
await page.waitForTimeout(800);
await page.screenshot({ path: "public/og.png" });
await browser.close();
