import { chromium } from "playwright";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

const baseUrl = process.env.VQA_BASE_URL || "http://localhost:3001";
const prefix = process.env.VQA_PREFIX || "capture";
const outDir = path.resolve("artifacts", "visual-qa");
await mkdir(outDir, { recursive: true });

const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 1680, height: 1080 } });
await page.goto(`${baseUrl}/diagram-lab`, { waitUntil: "networkidle", timeout: 60000 });

const preview = page.locator(".diagram-lab-preview-diagram").first();
const previewBefore = await preview.boundingBox();

const fretInput = page
  .locator('section:has(h3:has-text("把位与标记")) label:has-text("把位字号") input[type="number"]')
  .first();
await fretInput.fill("120");
await fretInput.blur();
await page.waitForTimeout(350);
const fretInputValue = await fretInput.inputValue();
const previewAfter = await preview.boundingBox();
await page.screenshot({
  path: path.join(outDir, `${prefix}-fret-label-120.png`),
  fullPage: true,
});

const arrow = page.locator(".diagram-lab-arrow-btn").first();
await arrow.hover();
await page.waitForTimeout(180);
await page.screenshot({
  path: path.join(outDir, `${prefix}-arrow-hover.png`),
  fullPage: true,
});

await arrow.click();
await page.waitForTimeout(180);
await page.screenshot({
  path: path.join(outDir, `${prefix}-arrow-click.png`),
  fullPage: true,
});

const report = {
  baseUrl,
  prefix,
  fretInputValue,
  previewBefore,
  previewAfter,
  generatedAt: new Date().toISOString(),
};
await writeFile(
  path.join(outDir, `${prefix}-fret-arrow-report.json`),
  JSON.stringify(report, null, 2),
  "utf8",
);

await browser.close();
console.log(JSON.stringify(report, null, 2));
